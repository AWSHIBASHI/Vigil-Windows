using System;
using System.IO;
using System.Text.Json;

namespace Vigil;

// Never rewrite the source profile when recovering to a new machine.
internal static class CloudProfiles {
    const string Pointer = "current-profile";
    public static string Resolve(string root) {
        var pointer=Path.Combine(root,Pointer);
        if(!File.Exists(pointer)) return root;
        var dir=DirectoryFor(root,File.ReadAllText(pointer).Trim());
        Validate(dir);
        return dir;
    }
    public static string Stage(string root) => DirectoryFor(root,Guid.NewGuid().ToString("N"));
    static string DirectoryFor(string root,string id) {
        if(!Guid.TryParseExact(id,"N",out _)) throw new InvalidDataException("资料目录无效。");
        return Path.Combine(root,"Profiles",id);
    }
    public static void Validate(string dir) {
        if(!Directory.Exists(Path.Combine(dir,"Tasks"))) throw new InvalidDataException("缺少任务目录。");
        using var doc=JsonDocument.Parse(File.ReadAllText(Path.Combine(dir,"sessions.json")));
        if(!doc.RootElement.TryGetProperty("rows",out var rows)||rows.ValueKind!=JsonValueKind.Array)
            throw new InvalidDataException("账本校验失败。");
    }
    public static void Select(string root,string dir) {
        var id=Path.GetFileName(dir);
        if(DirectoryFor(root,id)!=dir) throw new InvalidDataException();
        Validate(dir);
        var ptr=Path.Combine(root,Pointer);
        File.WriteAllText(ptr+".tmp",id);
        File.Move(ptr+".tmp",ptr,true);
    }
}
