using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace Vigil;

sealed class TaskNode {
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("fileName")] public string FileName { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("level")] public string Level { get; set; } = "action";          // goal | milestone | action
    [JsonPropertyName("horizon")] public string Horizon { get; set; } = "short";       // long | mid | short
    [JsonPropertyName("parent")] public string Parent { get; set; } = "";              // 父节点标题（不含 [[]]）
    [JsonPropertyName("parentId")] public string ParentId { get; set; } = "";
    [JsonPropertyName("status")] public string Status { get; set; } = "planning";      // planning | in-progress | paused | done
    [JsonPropertyName("firstStep")] public string FirstStep { get; set; } = "";
    [JsonPropertyName("criteria")] public string Criteria { get; set; } = "";
    [JsonPropertyName("timeEstimate")] public int TimeEstimate { get; set; }
    [JsonPropertyName("timeSpent")] public int TimeSpent { get; set; }
    [JsonPropertyName("scheduled")] public string Scheduled { get; set; } = "";
    [JsonPropertyName("due")] public string Due { get; set; } = "";
    [JsonPropertyName("projects")] public List<string> Projects { get; set; } = new();
    [JsonPropertyName("mentalEffort")] public int MentalEffort { get; set; }
    [JsonPropertyName("recurrence")] public string Recurrence { get; set; } = "";
    [JsonPropertyName("notes")] public string Notes { get; set; } = "";
    [JsonPropertyName("logs")] public List<string> Logs { get; set; } = new();
    [JsonPropertyName("isLegacy")] public bool IsLegacy { get; set; }
    [JsonPropertyName("extraKeys")] public List<string> ExtraKeys { get; set; } = new();
}

sealed record TaskLogRequest(
    string TaskId,
    string SessionId,
    long StartMs,
    long EndMs,
    int Minutes,
    string AppsSummary,
    string ActivitySummary);

sealed record TaskBatchDraft(
    [property: JsonPropertyName("tempId")] string TempId,
    [property: JsonPropertyName("title")] string Title,
    [property: JsonPropertyName("level")] string Level,
    [property: JsonPropertyName("horizon")] string Horizon,
    [property: JsonPropertyName("parentTempId")] string ParentTempId,
    [property: JsonPropertyName("parentId")] string ParentId,
    [property: JsonPropertyName("timeEstimate")] int TimeEstimate,
    [property: JsonPropertyName("firstStep")] string FirstStep,
    [property: JsonPropertyName("criteria")] string Criteria,
    [property: JsonPropertyName("mentalEffort")] int MentalEffort,
    [property: JsonPropertyName("scheduled")] string Scheduled,
    [property: JsonPropertyName("due")] string Due);

sealed class TaskStore {
    public const string LogStartMarker = "<!-- vigil:log:start -->";
    public const string LogEndMarker = "<!-- vigil:log:end -->";
    const string LogHeading = "## 专注投入记录（由 Vigil 自动维护）";

    static readonly HashSet<string> ManagedKeys = new(StringComparer.OrdinalIgnoreCase) {
        "id", "level", "horizon", "parent", "parentId", "status",
        "firstStep", "criteria", "timeEstimate", "timeSpent",
        "scheduled", "due", "projects", "mentalEffort", "recurrence"
    };

    static readonly HashSet<string> ReservedDeviceNames = new(StringComparer.OrdinalIgnoreCase) {
        "CON", "PRN", "AUX", "NUL",
        "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
        "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"
    };

    static readonly UTF8Encoding Utf8NoBom = new(encoderShouldEmitUTF8Identifier: false);
    static readonly Regex TopKeyRegex = new(@"^([A-Za-z0-9_\-]+)\s*:(.*)$", RegexOptions.Compiled);

    readonly HashSet<string> loggedSessions = new(StringComparer.Ordinal);
    public string DirectoryPath { get; private set; }
    public string DefaultDirectoryPath { get; }

    public TaskStore(string defaultDir) {
        DefaultDirectoryPath = Path.GetFullPath(defaultDir);
        DirectoryPath = DefaultDirectoryPath;
        Directory.CreateDirectory(DirectoryPath);
    }

    public bool IsDefaultDirectory =>
        string.Equals(
            Path.GetFullPath(DirectoryPath).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar),
            Path.GetFullPath(DefaultDirectoryPath).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar),
            StringComparison.OrdinalIgnoreCase);

    public void SetDirectory(string? dir) {
        if (string.IsNullOrWhiteSpace(dir)) {
            DirectoryPath = DefaultDirectoryPath;
        } else {
            DirectoryPath = Path.GetFullPath(dir.Trim());
        }
        Directory.CreateDirectory(DirectoryPath);
    }

    public static string SanitizeFileName(string? rawTitle) {
        var s = (rawTitle ?? "").Trim();
        var invalid = Path.GetInvalidFileNameChars();
        var sb = new StringBuilder(s.Length);
        foreach (var ch in s) {
            if (ch < 32 || invalid.Contains(ch) || ch == '/' || ch == '\\' || ch == ':' || ch == '*' || ch == '?' || ch == '"' || ch == '<' || ch == '>' || ch == '|') {
                sb.Append(' ');
            } else {
                sb.Append(ch);
            }
        }
        var clean = Regex.Replace(sb.ToString(), @"\s+", " ").Trim().Trim('.');
        if (clean.Length > 80) clean = clean[..80].Trim().Trim('.');
        if (string.IsNullOrWhiteSpace(clean)) clean = "未命名任务";
        if (ReservedDeviceNames.Contains(clean)) clean = "_" + clean;
        return clean;
    }

    public static string GenerateId() {
        var stamp = DateTime.Now.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var rand = Guid.NewGuid().ToString("N")[..6];
        return $"t_{stamp}_{rand}";
    }

    static string LegacyIdForFile(string fileName) {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(fileName.ToLowerInvariant()));
        return "legacy_" + Convert.ToHexString(hash)[..10].ToLowerInvariant();
    }

    public static string NormalizeStatus(string? raw) {
        return (raw ?? "").Trim().ToLowerInvariant() switch {
            "in-progress" or "in_progress" or "doing" or "active" => "in-progress",
            "paused" or "hold" or "on-hold" or "waiting" => "paused",
            "done" or "completed" or "finished" or "closed" => "done",
            "planning" or "open" or "todo" or "backlog" or "" => "planning",
            _ => "planning"
        };
    }

    public static string NormalizeLevel(string? raw, int timeEstimate = 0, bool isReferencedAsParent = false, bool hasParent = false) {
        var v = (raw ?? "").Trim().ToLowerInvariant();
        if (v is "goal" or "milestone" or "action") return v;
        if (isReferencedAsParent) return hasParent ? "milestone" : "goal";
        if (timeEstimate >= 300) return "milestone";
        return "action";
    }

    public static string NormalizeHorizon(string? raw, string level) {
        var v = (raw ?? "").Trim().ToLowerInvariant();
        if (v is "long" or "mid" or "short") return v;
        return level switch {
            "goal" => "long",
            "milestone" => "mid",
            _ => "short"
        };
    }

    public List<TaskNode> LoadAll() {
        if (!Directory.Exists(DirectoryPath)) return new List<TaskNode>();
        var files = Directory.GetFiles(DirectoryPath, "*.md", SearchOption.TopDirectoryOnly)
            .OrderBy(f => Path.GetFileName(f), StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var parsed = new List<(TaskNode Node, bool HasExplicitLevel)>();
        foreach (var file in files) {
            try {
                var raw = File.ReadAllText(file, Encoding.UTF8);
                var doc = ParseDocument(raw);
                var (node, hasLevel) = BuildNode(Path.GetFileName(file), doc);
                parsed.Add((node, hasLevel));
            } catch {
                // 跳过损坏或无法读取的非任务文件，不阻断整体加载
            }
        }

        // 第二遍：兼容无 level 的旧 TaskNotes 文件，按是否被引用柔和处理
        var referencedTitles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var referencedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var (n, _) in parsed) {
            if (!string.IsNullOrEmpty(n.Parent)) referencedTitles.Add(n.Parent);
            if (!string.IsNullOrEmpty(n.ParentId)) referencedIds.Add(n.ParentId);
        }
        foreach (var (n, hasLevel) in parsed) {
            if (!hasLevel) {
                bool isParent = referencedTitles.Contains(n.Title) || referencedIds.Contains(n.Id);
                bool hasParent = !string.IsNullOrEmpty(n.Parent) || !string.IsNullOrEmpty(n.ParentId);
                n.Level = NormalizeLevel("", n.TimeEstimate, isParent, hasParent);
                n.Horizon = NormalizeHorizon(n.Horizon, n.Level);
            }
        }

        return parsed.Select(x => x.Node).ToList();
    }

    public TaskNode SaveTask(TaskNode input, bool updateNotes = true) {
        Directory.CreateDirectory(DirectoryPath);
        var all = LoadAll();
        TaskNode? existing = null;
        if (!string.IsNullOrWhiteSpace(input.Id)) {
            existing = all.FirstOrDefault(x => string.Equals(x.Id, input.Id, StringComparison.OrdinalIgnoreCase));
        }
        if (existing == null && !string.IsNullOrWhiteSpace(input.FileName)) {
            existing = all.FirstOrDefault(x => string.Equals(x.FileName, input.FileName, StringComparison.OrdinalIgnoreCase));
        }

        var id = !string.IsNullOrWhiteSpace(input.Id)
            ? input.Id.Trim()
            : (existing != null && !string.IsNullOrWhiteSpace(existing.Id) ? existing.Id : GenerateId());
        var title = (input.Title ?? "").Trim();
        if (title == "") title = existing?.Title ?? "未命名任务";

        var level = NormalizeLevel(input.Level);
        var horizon = NormalizeHorizon(input.Horizon, level);
        var status = NormalizeStatus(input.Status);

        string parentId = (input.ParentId ?? "").Trim();
        string parentTitle = StripWikiLink(input.Parent);
        if (parentId == id) { parentId = ""; parentTitle = ""; }
        if (!string.IsNullOrEmpty(parentId)) {
            var pNode = all.FirstOrDefault(x => x.Id == parentId);
            if (pNode != null) parentTitle = pNode.Title;
        } else if (!string.IsNullOrEmpty(parentTitle)) {
            var pNode = all.FirstOrDefault(x => string.Equals(x.Title, parentTitle, StringComparison.OrdinalIgnoreCase));
            if (pNode != null) parentId = pNode.Id;
        }

        // 若目标节点有旧文件，读取原文档以无损保留未知字段、手写正文和日志区块
        string? oldFilePath = existing != null ? Path.Combine(DirectoryPath, existing.FileName) : null;
        ParsedMarkdown doc;
        if (oldFilePath != null && File.Exists(oldFilePath)) {
            doc = ParseDocument(File.ReadAllText(oldFilePath, Encoding.UTF8));
        } else {
            doc = new ParsedMarkdown();
        }

        string targetFileName;
        if (existing != null && string.Equals(existing.Title, title, StringComparison.Ordinal)) {
            targetFileName = existing.FileName;
        } else {
            targetFileName = PickUniqueFileName(title, existing?.FileName);
        }
        var targetPath = Path.Combine(DirectoryPath, targetFileName);
        var finalTitle = Path.GetFileNameWithoutExtension(targetFileName);

        var nodeToWrite = new TaskNode {
            Id = id,
            FileName = targetFileName,
            Title = finalTitle,
            Level = level,
            Horizon = horizon,
            Parent = parentTitle,
            ParentId = parentId,
            Status = status,
            FirstStep = (input.FirstStep ?? "").Trim(),
            Criteria = (input.Criteria ?? "").Trim(),
            TimeEstimate = Math.Max(0, Math.Min(100800, input.TimeEstimate)),
            TimeSpent = Math.Max(0, input.TimeSpent),
            Scheduled = NormalizeDate(input.Scheduled),
            Due = NormalizeDate(input.Due),
            Projects = (input.Projects ?? new List<string>()).Select(x => (x ?? "").Trim()).Where(x => x != "").Distinct().ToList(),
            MentalEffort = Math.Clamp(input.MentalEffort, 0, 5),
            Recurrence = (input.Recurrence ?? "").Trim(),
            Notes = input.Notes ?? ""
        };

        ApplyManagedFields(doc, nodeToWrite);
        if (updateNotes) {
            doc.BodyBeforeLog = NormalizeBody(nodeToWrite.Notes);
        }

        AtomicWrite(targetPath, SerializeDocument(doc));

        // 如果是重命名，删除旧文件并同步更新直接子节点的 parent 双链
        if (oldFilePath != null
            && !string.Equals(oldFilePath, targetPath, StringComparison.OrdinalIgnoreCase)
            && File.Exists(oldFilePath)) {
            try { File.Delete(oldFilePath); } catch { }
            foreach (var child in all.Where(c => c.ParentId == id || string.Equals(c.Parent, existing!.Title, StringComparison.OrdinalIgnoreCase))) {
                var cPath = Path.Combine(DirectoryPath, child.FileName);
                if (!File.Exists(cPath)) continue;
                var cDoc = ParseDocument(File.ReadAllText(cPath, Encoding.UTF8));
                SetScalar(cDoc, "parent", $"[[{finalTitle}]]", forceQuote: true);
                SetScalar(cDoc, "parentId", id);
                AtomicWrite(cPath, SerializeDocument(cDoc));
            }
        }

        var reloaded = ParseDocument(File.ReadAllText(targetPath, Encoding.UTF8));
        return BuildNode(targetFileName, reloaded).Node;
    }

    public TaskNode? SetStatus(string taskId, string newStatus) {
        var all = LoadAll();
        var target = all.FirstOrDefault(x => x.Id == taskId);
        if (target == null) return null;
        var path = Path.Combine(DirectoryPath, target.FileName);
        if (!File.Exists(path)) return null;

        var doc = ParseDocument(File.ReadAllText(path, Encoding.UTF8));
        var norm = NormalizeStatus(newStatus);
        if (string.IsNullOrWhiteSpace(GetScalar(doc, "id"))) {
            SetScalar(doc, "id", target.Id);
        }
        SetScalar(doc, "status", norm);
        AtomicWrite(path, SerializeDocument(doc));
        return BuildNode(target.FileName, ParseDocument(File.ReadAllText(path, Encoding.UTF8))).Node;
    }

    public bool DeleteTask(string taskId) {
        var all = LoadAll();
        var target = all.FirstOrDefault(x => x.Id == taskId);
        if (target == null) return false;
        var path = Path.Combine(DirectoryPath, target.FileName);
        if (File.Exists(path)) File.Delete(path);
        return true;
    }

    public List<TaskNode> SaveBatch(IReadOnlyList<TaskBatchDraft> drafts) {
        Directory.CreateDirectory(DirectoryPath);
        var existing = LoadAll();
        var idMap = new Dictionary<string, (string Id, string Title)>(StringComparer.OrdinalIgnoreCase);
        var created = new List<TaskNode>();

        // 按 goal -> milestone -> action 顺序落盘，确保父节点先有真实 ID 和文件名
        static int LevelOrder(string lv) => lv switch { "goal" => 0, "milestone" => 1, _ => 2 };
        var ordered = drafts
            .Where(d => !string.IsNullOrWhiteSpace(d.Title))
            .OrderBy(d => LevelOrder(NormalizeLevel(d.Level)))
            .ToList();

        foreach (var d in ordered) {
            string pId = "";
            string pTitle = "";
            if (!string.IsNullOrWhiteSpace(d.ParentTempId) && idMap.TryGetValue(d.ParentTempId.Trim(), out var mapped)) {
                pId = mapped.Id;
                pTitle = mapped.Title;
            } else if (!string.IsNullOrWhiteSpace(d.ParentId)) {
                var hit = existing.FirstOrDefault(x => x.Id == d.ParentId.Trim());
                if (hit != null) { pId = hit.Id; pTitle = hit.Title; }
            }

            var lv = NormalizeLevel(d.Level);
            var projects = new List<string>();
            if (!string.IsNullOrEmpty(pTitle)) projects.Add(pTitle);

            var saved = SaveTask(new TaskNode {
                Id = GenerateId(),
                Title = d.Title.Trim(),
                Level = lv,
                Horizon = NormalizeHorizon(d.Horizon, lv),
                Parent = pTitle,
                ParentId = pId,
                Status = lv == "goal" ? "in-progress" : "planning",
                FirstStep = (d.FirstStep ?? "").Trim(),
                Criteria = (d.Criteria ?? "").Trim(),
                TimeEstimate = Math.Max(0, d.TimeEstimate),
                TimeSpent = 0,
                Scheduled = NormalizeDate(d.Scheduled),
                Due = NormalizeDate(d.Due),
                Projects = projects,
                MentalEffort = d.MentalEffort is >= 1 and <= 5 ? d.MentalEffort : 2
            }, updateNotes: false);

            if (!string.IsNullOrWhiteSpace(d.TempId)) {
                idMap[d.TempId.Trim()] = (saved.Id, saved.Title);
            }
            existing.Add(saved);
            created.Add(saved);
        }
        return created;
    }

    public (bool Updated, TaskNode? Node) LogSession(TaskLogRequest req) {
        if (string.IsNullOrWhiteSpace(req.TaskId) || req.Minutes < 1) return (false, null);
        var sessionKey = !string.IsNullOrWhiteSpace(req.SessionId) ? req.TaskId + "|" + req.SessionId : "";
        if (sessionKey != "" && loggedSessions.Contains(sessionKey)) return (false, null);

        var all = LoadAll();
        var target = all.FirstOrDefault(x => x.Id == req.TaskId);
        if (target == null) return (false, null);
        var path = Path.Combine(DirectoryPath, target.FileName);
        if (!File.Exists(path)) return (false, null);

        var doc = ParseDocument(File.ReadAllText(path, Encoding.UTF8));
        var startDt = DateTimeOffset.FromUnixTimeMilliseconds(req.StartMs).ToLocalTime();
        var endDt = DateTimeOffset.FromUnixTimeMilliseconds(req.EndMs).ToLocalTime();
        var timeRange = $"{startDt:yyyy-MM-dd HH:mm}–{endDt:HH:mm}（{req.Minutes} 分）";
        var parts = new List<string> { $"- {timeRange}" };
        if (!string.IsNullOrWhiteSpace(req.AppsSummary)) parts.Add("应用：" + req.AppsSummary.Trim());
        if (!string.IsNullOrWhiteSpace(req.ActivitySummary)) parts.Add("语义：" + req.ActivitySummary.Trim());
        var entryLine = string.Join("｜", parts);

        // 跨重启幂等校验：如果日志区块已存在完全一致的条目，跳过重复累加
        if (doc.LogLines.Any(l => string.Equals(l.Trim(), entryLine, StringComparison.Ordinal))) {
            if (sessionKey != "") loggedSessions.Add(sessionKey);
            return (false, target);
        }

        // 增量补齐 id（兼容旧 TaskNotes 文件）
        if (string.IsNullOrWhiteSpace(GetScalar(doc, "id"))) {
            SetScalar(doc, "id", target.Id);
        }
        int curSpent = ParseInt(GetScalar(doc, "timeSpent"));
        SetScalar(doc, "timeSpent", (curSpent + req.Minutes).ToString(CultureInfo.InvariantCulture));
        if (NormalizeStatus(GetScalar(doc, "status")) == "planning") {
            SetScalar(doc, "status", "in-progress");
        }

        if (!doc.HasLogBlock) {
            doc.HasLogBlock = true;
            doc.LogLines.Add(LogHeading);
        } else if (!doc.LogLines.Any(l => l.TrimStart().StartsWith("##", StringComparison.Ordinal))) {
            doc.LogLines.Insert(0, LogHeading);
        }
        doc.LogLines.Add(entryLine);

        AtomicWrite(path, SerializeDocument(doc));
        if (sessionKey != "") loggedSessions.Add(sessionKey);
        return (true, BuildNode(target.FileName, ParseDocument(File.ReadAllText(path, Encoding.UTF8))).Node);
    }

    public void SeedVerifySamples() {
        Directory.CreateDirectory(DirectoryPath);
        foreach (var f in Directory.GetFiles(DirectoryPath, "*.md")) {
            try { File.Delete(f); } catch { }
        }
        var today = DateTime.Now.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var nextWeek = DateTime.Now.AddDays(7).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        var g1 = SaveTask(new TaskNode {
            Id = "t_demo_phd",
            Title = "申博整体推进",
            Level = "goal",
            Horizon = "long",
            Status = "in-progress",
            TimeEstimate = 2400,
            TimeSpent = 40,
            Due = DateTime.Now.AddDays(60).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            MentalEffort = 3,
            Notes = "保持低摩擦推进，每天至少完成 1 个 5 分钟起步动作。"
        });

        var m1 = SaveTask(new TaskNode {
            Id = "t_demo_p3",
            Title = "撰写 Paper3 初稿",
            Level = "milestone",
            Horizon = "mid",
            Parent = g1.Title,
            ParentId = g1.Id,
            Status = "in-progress",
            TimeEstimate = 900,
            TimeSpent = 25,
            Scheduled = today,
            Due = nextWeek,
            Projects = new List<string> { "申博", "Paper3" },
            MentalEffort = 4,
            Notes = "先啃文献和主线，不追求一次写完完美草稿。"
        });

        SaveTask(new TaskNode {
            Id = "t_demo_lit_done",
            Title = "列领域核心文献阅读清单",
            Level = "action",
            Horizon = "short",
            Parent = m1.Title,
            ParentId = m1.Id,
            Status = "done",
            FirstStep = "打开 Zotero 导出近 5 年高引眼动论文标题",
            TimeEstimate = 45,
            TimeSpent = 45,
            Projects = new List<string> { "申博", "Paper3" },
            MentalEffort = 2
        });

        SaveTask(new TaskNode {
            Id = "t_demo_lit_read",
            Title = "精读 5 篇核心眼动文献",
            Level = "action",
            Horizon = "short",
            Parent = m1.Title,
            ParentId = m1.Id,
            Status = "in-progress",
            FirstStep = "打开 Zotero 挑 1 篇核心眼动文献，先读摘要写 2 句话",
            Criteria = "梳理出 5 篇文献的眼动指标对比表",
            TimeEstimate = 45,
            TimeSpent = 35,
            Scheduled = today,
            Due = DateTime.Now.AddDays(3).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            Projects = new List<string> { "申博", "Paper3" },
            MentalEffort = 2,
            Notes = "重点对比注视时长与回视次数的统计口径。"
        });

        SaveTask(new TaskNode {
            Id = "t_demo_intro",
            Title = "梳理引言主线与 3 句核心问题",
            Level = "action",
            Horizon = "short",
            Parent = m1.Title,
            ParentId = m1.Id,
            Status = "planning",
            FirstStep = "在空白页写下研究问题的 3 个关键词",
            Criteria = "拉出 1 页纸引言大纲",
            TimeEstimate = 30,
            TimeSpent = 0,
            Scheduled = DateTime.Now.AddDays(1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            Projects = new List<string> { "申博", "Paper3" },
            MentalEffort = 3
        });

        var m2 = SaveTask(new TaskNode {
            Id = "t_demo_oral",
            Title = "每日英文口语与面试表达",
            Level = "milestone",
            Horizon = "mid",
            Parent = g1.Title,
            ParentId = g1.Id,
            Status = "in-progress",
            TimeEstimate = 300,
            TimeSpent = 60,
            Recurrence = "FREQ=DAILY",
            Projects = new List<string> { "申博" },
            MentalEffort = 2
        });

        SaveTask(new TaskNode {
            Id = "t_demo_oral_a1",
            Title = "跟读并复述 1 分钟研究自我介绍",
            Level = "action",
            Horizon = "short",
            Parent = m2.Title,
            ParentId = m2.Id,
            Status = "in-progress",
            FirstStep = "对着稿子大声念完前 3 句自我介绍",
            Criteria = "流畅录完 1 条 60 秒语音",
            TimeEstimate = 20,
            TimeSpent = 40,
            Scheduled = today,
            Projects = new List<string> { "申博" },
            MentalEffort = 1,
            Recurrence = "FREQ=DAILY"
        });

        // 附带一份旧 TaskNotes 格式示例文件（只读兼容验证）
        var legacyContent = """
            ---
            status: open
            priority: high
            scheduled: 2026-12-26
            contexts:
              - 电脑
            projects:
              - Paper4
            timeEstimate: 25
            tags:
              - task
              - 论文
            eisenhower: Q1
            timeOfDay: 上午
            mentalEffort: 2
            tasknotes_manual_order: demo_order_01
            ---

            兼容既有 Obsidian TaskNotes 文件：不强制改写原文件，手写笔记与专有属性完整保留。
            """;
        AtomicWrite(Path.Combine(DirectoryPath, "核对 Paper4 实验数据编码.md"), legacyContent.Replace("\r\n", "\n"));
    }

    string PickUniqueFileName(string title, string? currentFileName) {
        var baseName = SanitizeFileName(title);
        var candidate = baseName + ".md";
        int idx = 2;
        while (true) {
            if (currentFileName != null && string.Equals(candidate, currentFileName, StringComparison.OrdinalIgnoreCase)) {
                return candidate;
            }
            if (!File.Exists(Path.Combine(DirectoryPath, candidate))) {
                return candidate;
            }
            candidate = $"{baseName} ({idx++}).md";
        }
    }

    static void AtomicWrite(string path, string content) {
        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
        var tmp = path + ".tmp";
        File.WriteAllText(tmp, content, Utf8NoBom);
        File.Move(tmp, path, overwrite: true);
    }

    // ==================== Markdown & YAML 无损编解码 ====================

    sealed class YamlEntry {
        public string Key { get; set; } = ""; // 空字符串表示注释或空行
        public List<string> RawLines { get; set; } = new();
    }

    sealed class ParsedMarkdown {
        public bool HasFrontmatter { get; set; }
        public string NewLine { get; set; } = "\n";
        public List<YamlEntry> Entries { get; set; } = new();
        public string BodyBeforeLog { get; set; } = "";
        public bool HasLogBlock { get; set; }
        public List<string> LogLines { get; set; } = new();
        public string BodyAfterLog { get; set; } = "";
    }

    static ParsedMarkdown ParseDocument(string raw) {
        var doc = new ParsedMarkdown();
        if (string.IsNullOrEmpty(raw)) return doc;
        doc.NewLine = raw.Contains("\r\n", StringComparison.Ordinal) ? "\r\n" : "\n";
        var normalized = raw.Replace("\r\n", "\n");
        var lines = normalized.Split('\n');

        int bodyStartIdx = 0;
        if (lines.Length >= 2 && lines[0].Trim() == "---") {
            int endIdx = -1;
            for (int i = 1; i < lines.Length; i++) {
                if (lines[i].Trim() == "---") {
                    endIdx = i;
                    break;
                }
            }
            if (endIdx > 0) {
                doc.HasFrontmatter = true;
                bodyStartIdx = endIdx + 1;
                YamlEntry? current = null;
                for (int i = 1; i < endIdx; i++) {
                    var line = lines[i];
                    var m = TopKeyRegex.Match(line);
                    if (m.Success && !char.IsWhiteSpace(line[0])) {
                        current = new YamlEntry { Key = m.Groups[1].Value, RawLines = new List<string> { line } };
                        doc.Entries.Add(current);
                    } else if (current != null && (line.StartsWith(" ") || line.StartsWith("\t"))) {
                        current.RawLines.Add(line);
                    } else {
                        current = null;
                        doc.Entries.Add(new YamlEntry { Key = "", RawLines = new List<string> { line } });
                    }
                }
            }
        }

        var body = string.Join("\n", lines.Skip(bodyStartIdx));
        int sIdx = body.IndexOf(LogStartMarker, StringComparison.Ordinal);
        int eIdx = sIdx >= 0 ? body.IndexOf(LogEndMarker, sIdx + LogStartMarker.Length, StringComparison.Ordinal) : -1;
        if (sIdx >= 0 && eIdx > sIdx) {
            doc.HasLogBlock = true;
            doc.BodyBeforeLog = body[..sIdx].Trim('\n');
            var inner = body[(sIdx + LogStartMarker.Length)..eIdx].Trim('\n');
            doc.LogLines = inner == ""
                ? new List<string>()
                : inner.Split('\n').Select(x => x.TrimEnd()).Where(x => x != "").ToList();
            doc.BodyAfterLog = body[(eIdx + LogEndMarker.Length)..].Trim('\n');
        } else {
            doc.BodyBeforeLog = body.Trim('\n');
        }

        return doc;
    }

    static string SerializeDocument(ParsedMarkdown doc) {
        var nl = doc.NewLine;
        var sb = new StringBuilder();
        if (doc.HasFrontmatter || doc.Entries.Count > 0) {
            sb.Append("---").Append(nl);
            foreach (var entry in doc.Entries) {
                foreach (var line in entry.RawLines) {
                    sb.Append(line).Append(nl);
                }
            }
            sb.Append("---").Append(nl);
        }

        bool hasBefore = !string.IsNullOrWhiteSpace(doc.BodyBeforeLog);
        bool hasAfter = !string.IsNullOrWhiteSpace(doc.BodyAfterLog);

        if (hasBefore) {
            sb.Append(nl).Append(doc.BodyBeforeLog.Trim('\n').Replace("\n", nl)).Append(nl);
        }

        if (doc.HasLogBlock) {
            sb.Append(nl).Append(LogStartMarker).Append(nl);
            foreach (var l in doc.LogLines) {
                sb.Append(l).Append(nl);
            }
            sb.Append(LogEndMarker).Append(nl);
        }

        if (hasAfter) {
            sb.Append(nl).Append(doc.BodyAfterLog.Trim('\n').Replace("\n", nl)).Append(nl);
        }

        return sb.ToString();
    }

    static (TaskNode Node, bool HasExplicitLevel) BuildNode(string fileName, ParsedMarkdown doc) {
        var rawId = GetScalar(doc, "id");
        var rawLevel = GetScalar(doc, "level");
        var timeEst = ParseInt(GetScalar(doc, "timeEstimate"));
        var parentRaw = GetScalar(doc, "parent");
        var parentId = GetScalar(doc, "parentId");
        bool hasExplicitLevel = !string.IsNullOrWhiteSpace(rawLevel);
        var level = NormalizeLevel(rawLevel, timeEst, isReferencedAsParent: false, hasParent: !string.IsNullOrEmpty(parentRaw) || !string.IsNullOrEmpty(parentId));

        var extraKeys = doc.Entries
            .Where(e => !string.IsNullOrEmpty(e.Key) && !ManagedKeys.Contains(e.Key))
            .Select(e => e.Key)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var node = new TaskNode {
            Id = !string.IsNullOrWhiteSpace(rawId) ? rawId : LegacyIdForFile(fileName),
            FileName = fileName,
            Title = Path.GetFileNameWithoutExtension(fileName),
            Level = level,
            Horizon = NormalizeHorizon(GetScalar(doc, "horizon"), level),
            Parent = StripWikiLink(parentRaw),
            ParentId = parentId,
            Status = NormalizeStatus(GetScalar(doc, "status")),
            FirstStep = GetScalar(doc, "firstStep"),
            Criteria = GetScalar(doc, "criteria"),
            TimeEstimate = timeEst,
            TimeSpent = ParseInt(GetScalar(doc, "timeSpent")),
            Scheduled = NormalizeDate(GetScalar(doc, "scheduled")),
            Due = NormalizeDate(GetScalar(doc, "due")),
            Projects = GetList(doc, "projects"),
            MentalEffort = Math.Clamp(ParseInt(GetScalar(doc, "mentalEffort")), 0, 5),
            Recurrence = GetScalar(doc, "recurrence"),
            Notes = doc.BodyBeforeLog.Trim(),
            Logs = doc.LogLines.Where(l => l.TrimStart().StartsWith("- ", StringComparison.Ordinal)).ToList(),
            IsLegacy = string.IsNullOrWhiteSpace(rawId) || !hasExplicitLevel,
            ExtraKeys = extraKeys
        };
        return (node, hasExplicitLevel);
    }

    static void ApplyManagedFields(ParsedMarkdown doc, TaskNode n) {
        doc.HasFrontmatter = true;
        SetScalar(doc, "id", n.Id);
        SetScalar(doc, "level", n.Level);
        SetScalar(doc, "horizon", n.Horizon);
        if (!string.IsNullOrEmpty(n.Parent)) SetScalar(doc, "parent", $"[[{n.Parent}]]", forceQuote: true);
        else RemoveKey(doc, "parent");
        if (!string.IsNullOrEmpty(n.ParentId)) SetScalar(doc, "parentId", n.ParentId);
        else RemoveKey(doc, "parentId");
        SetScalar(doc, "status", n.Status);
        if (!string.IsNullOrEmpty(n.FirstStep)) SetScalar(doc, "firstStep", n.FirstStep);
        else RemoveKey(doc, "firstStep");
        if (!string.IsNullOrEmpty(n.Criteria)) SetScalar(doc, "criteria", n.Criteria);
        else RemoveKey(doc, "criteria");
        if (n.TimeEstimate > 0 || HasKey(doc, "timeEstimate")) SetScalar(doc, "timeEstimate", n.TimeEstimate.ToString(CultureInfo.InvariantCulture));
        if (n.TimeSpent > 0 || HasKey(doc, "timeSpent")) SetScalar(doc, "timeSpent", n.TimeSpent.ToString(CultureInfo.InvariantCulture));
        if (!string.IsNullOrEmpty(n.Scheduled)) SetScalar(doc, "scheduled", n.Scheduled);
        else RemoveKey(doc, "scheduled");
        if (!string.IsNullOrEmpty(n.Due)) SetScalar(doc, "due", n.Due);
        else RemoveKey(doc, "due");
        if (n.Projects.Count > 0) SetList(doc, "projects", n.Projects);
        else RemoveKey(doc, "projects");
        if (n.MentalEffort > 0) SetScalar(doc, "mentalEffort", n.MentalEffort.ToString(CultureInfo.InvariantCulture));
        else RemoveKey(doc, "mentalEffort");
        if (!string.IsNullOrEmpty(n.Recurrence)) SetScalar(doc, "recurrence", n.Recurrence);
        else RemoveKey(doc, "recurrence");
    }

    static bool HasKey(ParsedMarkdown doc, string key) =>
        doc.Entries.Any(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));

    static void RemoveKey(ParsedMarkdown doc, string key) =>
        doc.Entries.RemoveAll(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));

    static void SetScalar(ParsedMarkdown doc, string key, string value, bool forceQuote = false) {
        var line = $"{key}: {FormatYamlScalar(value, forceQuote)}";
        var hit = doc.Entries.FirstOrDefault(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));
        if (hit != null) {
            hit.Key = key;
            hit.RawLines = new List<string> { line };
        } else {
            doc.Entries.Add(new YamlEntry { Key = key, RawLines = new List<string> { line } });
        }
    }

    static void SetList(ParsedMarkdown doc, string key, List<string> values) {
        var lines = new List<string> { $"{key}:" };
        foreach (var v in values) {
            lines.Add($"  - {FormatYamlScalar(v, forceQuote: false)}");
        }
        var hit = doc.Entries.FirstOrDefault(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));
        if (hit != null) {
            hit.Key = key;
            hit.RawLines = lines;
        } else {
            doc.Entries.Add(new YamlEntry { Key = key, RawLines = lines });
        }
    }

    static string GetScalar(ParsedMarkdown doc, string key) {
        var hit = doc.Entries.FirstOrDefault(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));
        if (hit == null || hit.RawLines.Count == 0) return "";
        var m = TopKeyRegex.Match(hit.RawLines[0]);
        if (!m.Success) return "";
        return UnquoteYaml(m.Groups[2].Value.Trim());
    }

    static List<string> GetList(ParsedMarkdown doc, string key) {
        var hit = doc.Entries.FirstOrDefault(e => string.Equals(e.Key, key, StringComparison.OrdinalIgnoreCase));
        if (hit == null || hit.RawLines.Count == 0) return new List<string>();
        var list = new List<string>();
        var m = TopKeyRegex.Match(hit.RawLines[0]);
        if (m.Success) {
            var rest = m.Groups[2].Value.Trim();
            if (rest.StartsWith("[") && rest.EndsWith("]")) {
                var inner = rest[1..^1].Trim();
                if (inner != "") {
                    foreach (var part in SplitInlineArray(inner)) {
                        var v = UnquoteYaml(part.Trim());
                        if (v != "") list.Add(v);
                    }
                }
                return list;
            } else if (rest != "") {
                var v = UnquoteYaml(rest);
                if (v != "") list.Add(v);
            }
        }
        for (int i = 1; i < hit.RawLines.Count; i++) {
            var t = hit.RawLines[i].Trim();
            if (t.StartsWith("- ", StringComparison.Ordinal)) {
                var v = UnquoteYaml(t[2..].Trim());
                if (v != "") list.Add(v);
            }
        }
        return list;
    }

    static IEnumerable<string> SplitInlineArray(string s) {
        var sb = new StringBuilder();
        char quote = '\0';
        for (int i = 0; i < s.Length; i++) {
            var ch = s[i];
            if (quote != '\0') {
                sb.Append(ch);
                if (ch == quote && (i == 0 || s[i - 1] != '\\')) quote = '\0';
            } else if (ch == '"' || ch == '\'') {
                quote = ch;
                sb.Append(ch);
            } else if (ch == ',') {
                yield return sb.ToString();
                sb.Clear();
            } else {
                sb.Append(ch);
            }
        }
        if (sb.Length > 0) yield return sb.ToString();
    }

    static string UnquoteYaml(string s) {
        if (s.Length >= 2 && s[0] == '"' && s[^1] == '"') {
            return s[1..^1].Replace("\\\"", "\"").Replace("\\\\", "\\");
        }
        if (s.Length >= 2 && s[0] == '\'' && s[^1] == '\'') {
            return s[1..^1].Replace("''", "'");
        }
        return s;
    }

    static string FormatYamlScalar(string value, bool forceQuote) {
        var clean = (value ?? "").Replace("\r", " ").Replace("\n", " ").Trim();
        if (forceQuote || NeedsYamlQuote(clean)) {
            return "\"" + clean.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
        }
        return clean;
    }

    static bool NeedsYamlQuote(string s) {
        if (s == "") return true;
        if (s.StartsWith("[[") || s.Contains(": ") || s.Contains(" #") || s.StartsWith("#") || s.StartsWith("-") || s.StartsWith("[") || s.StartsWith("{") || s.StartsWith("\"") || s.StartsWith("'"))
            return true;
        return false;
    }

    static string StripWikiLink(string? raw) {
        var s = (raw ?? "").Trim();
        if (s.StartsWith("[[") && s.EndsWith("]]") && s.Length > 4) {
            s = s[2..^2].Trim();
            int pipe = s.IndexOf('|');
            if (pipe >= 0) s = s[..pipe].Trim();
        }
        return s;
    }

    static int ParseInt(string? raw) {
        if (string.IsNullOrWhiteSpace(raw)) return 0;
        return int.TryParse(raw.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var n) ? n : 0;
    }

    static string NormalizeDate(string? raw) {
        var s = (raw ?? "").Trim();
        if (s == "") return "";
        if (s.Length >= 10 && Regex.IsMatch(s[..10], @"^\d{4}-\d{2}-\d{2}$")) return s[..10];
        return "";
    }

    static string NormalizeBody(string raw) => (raw ?? "").Replace("\r\n", "\n").Trim('\n');
}
