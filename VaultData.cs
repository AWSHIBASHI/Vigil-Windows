using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace Vigil;

internal sealed record VaultPreview(int Rows, int Tasks, int Presets, long Bytes, string From, string To, long CreatedAt);

internal sealed partial class Vault {
    const int MiB = 1024 * 1024, MaxBlock = 8 * MiB - 28, MaxTotal = 128 * MiB, MaxCount = 50000;
    sealed record Item(string Name, byte[] Bytes) {
        public string Hash { get; } = Convert.ToHexString(SHA256.HashData(Bytes));
    }
    sealed record Snapshot(List<Item> Items, VaultPreview Preview);

    static void Require(bool valid, string message = "资料格式或完整性校验失败。") {
        if (!valid) throw new InvalidDataException(message);
    }

    static void CheckPath(string path) {
        for (string? part = Path.GetFullPath(path); part != null; part = Path.GetDirectoryName(part))
            if (Path.Exists(part)) Require(!File.GetAttributes(part).HasFlag(FileAttributes.ReparsePoint), "不支持链接或重定向目录。");
    }

    static byte[] Read(string path, long max) {
        CheckPath(path);
        using var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        Require(input.Length <= max, "文件超出可同步大小。");
        var bytes = new byte[(int)input.Length];
        input.ReadExactly(bytes);
        return bytes;
    }

    static void CheckName(string name) {
        Require(name.Length is >3 and <=255 && name.EndsWith(".md", StringComparison.OrdinalIgnoreCase) &&
            name.IndexOfAny(Path.GetInvalidFileNameChars()) < 0 && name.IndexOfAny("\\/:*?\"<>|".ToCharArray()) < 0 &&
            !Regex.IsMatch(name, @"^(CON(IN\$|OUT\$)?|PRN|AUX|NUL|COM[0-9¹²³]|LPT[0-9¹²³]) *\.", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant),
            "任务文件名无效。");
    }

    // Match TaskStore's filename-based fallback for old Markdown without a front matter id.
    static string TaskIdentity(string file, byte[] bytes) {
        using var reader = new StreamReader(new MemoryStream(bytes), Encoding.UTF8, true);
        if (reader.ReadLine()?.Trim()=="---") {
            while (reader.ReadLine() is string line && line.Trim()!="---") {
                if (!line.StartsWith("id:", StringComparison.OrdinalIgnoreCase)) continue;
                var id=line[3..].Trim().Trim('"','\'');
                if (id.Length>0) return id;
            }
        }
        return "legacy_" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(file.ToLowerInvariant())))[..10].ToLowerInvariant();
    }

    static JsonObject Pick(JsonObject src, string keys) {
        var result = new JsonObject();
        foreach (var key in keys.Split(' ')) {
            if (src[key] is not JsonNode value) continue;
            Require(value is JsonValue);
            result.Add(key,value.DeepClone());
        }
        return result;
    }

    static JsonObject PortableRow(JsonObject row, bool detailed) {
        // Append identity in a canonical position, including when the original file had no id.
        var result = Pick(row,"task plan criteria start last end note result reflection includeIdle taskId warmupMin taskLogged taskLoggedMin privateOnly offline");
        var start = row["start"]!.GetValue<long>();
        var end = row["end"]!.GetValue<long>();
        Require(end>=start && row["spans"] is JsonArray, "存在缺少时间区间的旧记录，请先核对。");
        var id = row["id"]?.ToString();
        result["id"] = string.IsNullOrWhiteSpace(id) ? FormattableString.Invariant($"old_{start}_{end}") : id;
        var spans = new JsonArray();
        foreach (var raw in row["spans"]!.AsArray()) {
            var span = raw!.AsArray();
            var a = span[0]!.GetValue<long>();
            var b = span[1]!.GetValue<long>();
            var kind = span[2]!.GetValue<string>();
            Require(a<=b && kind is "work" or "idle" or "break");
            // Mirror core.js stats() exactly while suppressing unselected idle history.
            if (!detailed && kind=="idle") {
                if (row["includeIdle"]?.GetValue<bool>()!=true) continue;
                kind="work";
            }
            if (!detailed && spans.Count>0 && spans[^1]![1]!.GetValue<long>()==a && spans[^1]![2]!.ToString()==kind)
                spans[^1]![1]=b;
            else spans.Add(new JsonArray(a,b,kind));
        }
        result["spans"] = spans;
        var apps = new JsonObject();
        var events = new JsonArray();
        var segments = new JsonArray();
        if (detailed) {
            foreach (var (name,ms) in row["apps"]?.AsObject() ?? new())
                if (!name.Contains('/') && !name.Contains('\\') && !name.Contains(':')) apps[name] = ms!.GetValue<long>();
            foreach (var ev in row["events"]?.AsArray() ?? new()) events.Add(Pick(ev!.AsObject(),"at kind"));
            foreach (var seg in row["segments"]?.AsArray() ?? new()) segments.Add(Pick(seg!.AsObject(),"start end level activity hits count"));
        }
        result["apps"]=apps;
        result["events"]=events;
        result["segments"]=segments;
        return result;
    }

    public static VaultPreview Inspect(string db,string taskDir,string[] files,bool detailed) =>
        Scan(db,taskDir,files,detailed).Preview;

    static Snapshot Scan(string db,string taskDir,string[] files,bool detailed) {
        var bytes = Read(db,MaxTotal);
        var json = JsonNode.Parse(bytes.AsSpan().StartsWith(Encoding.UTF8.Preamble) ? bytes.AsSpan(3) : bytes)!.AsObject();
        Require(json["rows"] is JsonArray,"账本格式不受支持。");
        var rows = json["rows"]!.AsArray();
        var items = new List<Item>();
        var names = new HashSet<string>(StringComparer.Ordinal);
        var tasks = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var taskIds = new HashSet<string>(StringComparer.Ordinal);
        long total = 0, first = long.MaxValue, last = long.MinValue;
        void Add(string name, byte[] data) {
            Require(names.Add(name),"检测到重复记录标识，请先核对。");
            total+=data.Length;
            Require(items.Count<MaxCount && data.Length<=MaxBlock && total<=MaxTotal,"资料超过同步大小或数量限制。");
            items.Add(new(name,data));
        }

        foreach (var row in rows) {
            var clean = PortableRow(row!.AsObject(),detailed);
            first=Math.Min(first,clean["start"]!.GetValue<long>());
            last=Math.Max(last,clean["end"]!.GetValue<long>());
            Add("r/"+clean["id"],JsonSerializer.SerializeToUtf8Bytes(clean));
        }
        var presets = new JsonArray();
        foreach (var preset in json["presets"]?.AsArray() ?? new())
            presets.Add(Pick(preset!.AsObject(),"id task plan criteria"));
        Add("presets",JsonSerializer.SerializeToUtf8Bytes(presets));
        Add("prefs",JsonSerializer.SerializeToUtf8Bytes(Pick(json["prefs"]?.AsObject() ?? new(),
            "quietEnd level2Card level2Sound awayPromptMin onboardingDone")));
        foreach (var section in new[]{"dayDigests","restDays"}) {
            var data = json[section]?.AsObject() ?? new();
            foreach (var (date,value) in data) {
                Require(DateOnly.TryParseExact(date,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out _));
                Require(section=="dayDigests" ? value?.GetValueKind()==JsonValueKind.String :
                    value?.GetValueKind() is JsonValueKind.True or JsonValueKind.False);
            }
            Add(section,JsonSerializer.SerializeToUtf8Bytes(data));
        }

        foreach (var file in files.OrderBy(f=>f,StringComparer.Ordinal)) {
            CheckName(file);
            Require(tasks.Add(file),"任务重名，请先核对。");
            var path=Path.Combine(taskDir,file);
            Require(File.Exists(path),"已选任务无法读取，请重新核对目录与勾选范围。");
            var data=Read(path,MaxBlock);
            Require(taskIds.Add(TaskIdentity(file,data)),"检测到重复任务标识，请先核对。");
            Add("t/"+file,data);
        }
        string Date(long time) => rows.Count==0 ? "" :
            DateTimeOffset.FromUnixTimeMilliseconds(time).ToOffset(TimeSpan.FromHours(8)).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
        return new(items,new(rows.Count,tasks.Count,presets.Count,total,Date(first),Date(last),DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()));
    }

    static void WriteNew(string path, byte[] bytes) {
        using var file = new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None);
        file.Write(bytes);
        file.Flush(true);
    }

    // No source file is overwritten. Only publish the sibling directory after a full read-back.
    static void Stage(string destination, Manifest manifest, List<Item> items) {
        var target=Path.TrimEndingDirectorySeparator(Path.GetFullPath(destination));
        CheckPath(target);
        Require(!Path.Exists(target) || Directory.Exists(target) && !Directory.EnumerateFileSystemEntries(target).Any(),"恢复目录必须为空。");
        var parent=Path.GetDirectoryName(target)!;
        Directory.CreateDirectory(parent);
        var staging=Path.Combine(parent,".restoring-"+Guid.NewGuid().ToString("N"));
        var tasks=Path.Combine(staging,"Tasks");
        var db=Path.Combine(staging,"sessions.json");
        var files=new List<string>();
        var rows=new JsonArray();
        var ledger = new JsonObject { ["rows"]=rows };
        Directory.CreateDirectory(tasks);
        try {
            foreach (var item in items) {
                if (item.Name.StartsWith("t/",StringComparison.Ordinal)) {
                    string file=item.Name[2..];
                    CheckName(file);
                    WriteNew(Path.Combine(tasks,file),item.Bytes);
                    files.Add(file);
                } else if (item.Name.StartsWith("r/",StringComparison.Ordinal)) rows.Add(JsonNode.Parse(item.Bytes));
                else {
                    Require(item.Name is "prefs" or "presets" or "dayDigests" or "restDays");
                    ledger.Add(item.Name,JsonNode.Parse(item.Bytes));
                }
            }
            WriteNew(db,JsonSerializer.SerializeToUtf8Bytes(ledger));
            var readBack=Scan(db,tasks,files.ToArray(),manifest.Detailed);
            Require(Same(manifest,readBack) && readBack.Preview with {CreatedAt=manifest.Preview.CreatedAt} == manifest.Preview);
            if (Directory.Exists(target)) Directory.Delete(target);
            Directory.Move(staging,target);
        } finally {
            if (Directory.Exists(staging)) Directory.Delete(staging,true);
        }
    }
}
