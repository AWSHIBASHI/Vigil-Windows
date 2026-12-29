using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Vigil;

static void Check(bool test) {
    if (!test) throw new Exception("Vault test failed");
}
static async Task Reject(Func<Task> action) {
    try { await action(); }
    catch (Exception ex) when (ex is IOException or InvalidDataException or System.Security.Cryptography.CryptographicException or JsonException or InvalidOperationException) { return; }
    throw new Exception("Expected rejection");
}

var versions = new List<JsonObject>();
var objects = new Dictionary<string, string>();
int puts = 0;
int gets = 0;
bool drop = true, lost = false, writer = true;
string account = "alice";
Task<JsonObject> Server(string method,string path,object? body) {
    var data = JsonSerializer.SerializeToNode(body)?.AsObject();
    var id = path.Split('/').Last();
    Check(!path.Contains("secret") && !($"{data}").Contains("secret"));
    JsonObject response;
    if (path == "/v2/personal/versions")
        response = new() {["head"] = (long)versions.Count,["accountId"]=account,["writer"]=writer,["envelope"]=versions.LastOrDefault()?["envelope"]?.ToString() ?? ""};
    else if (path == "/v2/personal/commit") {
        Check(data!["baseVersion"]!.GetValue<long>()==versions.Count);
        Check(data["objects"]!.AsArray().All(o=>objects.ContainsKey(o!.ToString())));
        versions.Add(data);
        if(lost) { lost=false; throw new IOException(); }
        response = new(){["head"]=(long)versions.Count};
    } else if (path.StartsWith("/v2/personal/versions/")) {
        response = versions[int.Parse(id)-1];
    } else if (path.StartsWith("/v2/personal/objects/") && method=="PUT") {
        puts++;
        if(drop && puts==2) { drop=false; throw new IOException(); }
        var cipher = data!["data"]!.ToString();
        Check(objects.TryAdd(id,cipher) || objects[id]==cipher);
        response = new();
    } else {
        if (++gets==5) throw new IOException();
        response = new(){["data"]=objects[id]};
    }
    return Task.FromResult(response);
}

var dir = Directory.CreateTempSubdirectory("vigil-vault-test-");
try {
    string At(string name) => Path.Combine(dir.FullName,name);
    var db = At("sessions.json");
    var tasks = dir.CreateSubdirectory("Tasks").FullName;
    var files = new[]{"secret.md"}.Concat(Enumerable.Range(1,35).Select(i=>$"secret_{i}.md")).ToArray();
    foreach(var name in files.Skip(1)) File.WriteAllText(Path.Combine(tasks,name),"legacy task " + name);
    var file = Path.Combine(tasks,files[0]);
    var source = "---\r\nid: t_a\r\nfoo: unknown\r\n---\nsecret handwritten";
    File.WriteAllText(file,source,Encoding.UTF8);
    var rows = Enumerable.Range(0,1248).Select(i=>new {id=$"r{i}",task="secret",taskId="t_a",start=1000L+i,end=61000L+i,privateOnly=i%2==1,includeIdle=false,
        spans=new object[][]{[1000L+i,60000L+i,"work"],[60000L+i,61000L+i,"idle"]},
        apps=new {sensitive=30},segments=new[]{new {activity="sensitive",windowTitle="excluded"}},events=new[]{new {at=1010,kind="away",screenshot="excluded"}}
    }).ToArray();
    File.WriteAllText(db,JsonSerializer.Serialize(new {
        rows,presets=Enumerable.Range(1,8).Select(i=>new {id=$"p{i}",task="secret"}),prefs=new {taskDir="excluded",quietEnd=true},
        partner=new {token="excluded"},live=new {task="excluded"},cloud=new {apiKey="excluded"},
        dayDigests=new Dictionary<string,string>{{"2026-01-01","secret"}}
    }));
    var key = Vault.NewKey();
    var v = new Vault(Server);
    Task<long> Upload(long head) => v.UploadAsync(key,head,db,tasks,files,false);
    await Reject(()=>Upload(0));
    Check(versions.Count==0);
    v = new Vault(Server);
    Check(await Upload(0)==1);
    Check(puts==objects.Count+1);
    int initial = puts;
    Check(await Upload(1)==1 && initial==puts);
    File.AppendAllText(file,"\nedit");
    lost=true;
    await Reject(()=>Upload(1));
    v = new Vault(Server);
    Check(await Upload(1)==2 && initial+1==puts && versions.Count==2);
    await Reject(()=>Upload(0));
    writer=false;
    await Reject(()=>Upload(2));
    var preview=await v.PreviewAsync(key,2);
    Check(preview is {Rows:1248,Tasks:36,Presets:8});
    await Reject(()=>v.RestoreAsync(Vault.NewKey(),2,At("bad")));
    account="bob";
    await Reject(()=>v.PreviewAsync(key,2));
    account="alice";
    await Reject(()=>v.RestoreAsync(key,2,At("bad")));
    await v.RestoreAsync(key,2,At("new"));
    Check(gets==versions[1]["objects"]!.AsArray().Count+1);
    var restored=File.ReadAllText(At("new/sessions.json"));
    var ledger=JsonNode.Parse(restored)!;
    Check(!restored.Contains("excluded") && !restored.Contains("sensitive") && restored.Contains("secret"));
    Check(ledger["rows"]![1]!["privateOnly"]!.GetValue<bool>() && ledger["rows"]![0]!["taskId"]!.ToString()=="t_a");
    Check(!ledger["rows"]![0]!["privateOnly"]!.GetValue<bool>() && ledger["presets"]!.AsArray().Count==8);
    Check(files.All(name=>File.ReadAllBytes(Path.Combine(tasks,name)).SequenceEqual(File.ReadAllBytes(At("new/Tasks/"+name)))));
    Check(ledger["rows"]!.AsArray().All(r=>r!["spans"]![0]![1]!.GetValue<long>()-r["spans"]![0]![0]!.GetValue<long>()==59000));
    Check(File.ReadAllBytes(file).SequenceEqual(File.ReadAllBytes(At("new/Tasks/secret.md"))));
    await Reject(()=>v.RestoreAsync(key,1,At("new")));
    var target=objects.Keys.First();
    var before=objects[target];
    objects[target]=Convert.ToBase64String(new byte[128]);
    await Reject(()=>v.RestoreAsync(key,1,At("bad")));
    Check(!Directory.Exists(At("bad")));
    objects[target]=before;
    writer=true;
    var newKey=Vault.NewKey();
    lost=true;
    await Reject(()=>v.RewrapAsync(key,newKey,2));
    Check(await v.RewrapAsync(key,newKey,2)==3);
    await Reject(()=>v.PreviewAsync(key,1));
    await v.RestoreAsync(newKey,1,At("old"));
    Check(File.ReadAllText(At("old/Tasks/secret.md"))==source);
    await Reject(()=>v.UploadAsync(newKey,3,db,tasks,[],false));
    await Reject(()=>v.UploadAsync(newKey,3,db,tasks,["../secret.md"],false));
    await Reject(()=>v.UploadAsync(newKey,3,db,tasks,["missing.md"],false));
    var oldData=At("legacy.json");
    var legacyRow=new {start=57540000L,end=57660000L,task="legacy",includeIdle=true,
        spans=new object[][]{[57540000L,57600000L,"work"],[57600000L,57660000L,"idle"]}};
    File.WriteAllText(oldData,JsonSerializer.Serialize(new {rows=new[]{legacyRow,legacyRow}}));
    await Reject(()=>v.UploadAsync(newKey,3,oldData,tasks,files,false));
    File.WriteAllText(oldData,JsonSerializer.Serialize(new {rows=new[]{legacyRow}}));
    v.Export(key,oldData,tasks,[],false,At("legacy.vigil"));
    Check(Vault.InspectPackage(key,At("legacy.vigil")) is {From:"1970-01-01",To:"1970-01-02"});
    v.Import(key,At("legacy.vigil"),At("legacy"));
    var legacy=JsonNode.Parse(File.ReadAllText(At("legacy/sessions.json")))!["rows"]![0]!;
    Check(legacy["id"]!.ToString()=="old_57540000_57660000" &&
          legacy["spans"]!.AsArray().Count==1 && legacy["spans"]![0]![1]!.GetValue<long>()==57660000L);
    var pack=At("backup.vigil");
    v=new Vault((_,_,_)=>throw new Exception("offline"));
    v.Export(key,db,tasks,files,true,pack);
    Check(Vault.InspectPackage(key,pack).Rows==1248 && !File.ReadAllText(pack).Contains("secret"));
    v.Import(key,pack,At("offline"));
    var details=File.ReadAllText(At("offline/sessions.json"));
    Check(details.Contains("sensitive") && !details.Contains("excluded"));
    var bytes=File.ReadAllBytes(pack);
    bytes[bytes.Length/2]^=1;
    File.WriteAllBytes(pack,bytes);
    await Reject(()=>Task.Run(()=>v.Import(key,pack,At("bad"))));
    Check(!Directory.Exists(At("bad")));
    Console.WriteLine("Vault tests passed");
} finally {
    dir.Delete(true);
}
