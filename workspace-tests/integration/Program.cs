extern alias syncserver;
using Vigil;
using System.Text.Json.Nodes;
using System.Text.Json;
using System.Security.Cryptography;

var root=Path.Combine(Path.GetTempPath(),"vigil-dev-test-"+Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(root);
void Check(bool ok,string name) {
    if(!ok)throw new Exception(name);
    Console.WriteLine($"PASS {name}");
}
try {
    var profiles=typeof(SecretStore).Assembly.GetType("Vigil.CloudProfiles");
    Check(profiles!=null,"desktop profile manager available");
    var resolve=profiles!.GetMethod("Resolve")!;
    string Active()=>(string)resolve.Invoke(null,[root])!;
    Check(Active()==root,"initial profile uses original data");
    File.WriteAllText(Path.Combine(root,"sessions.json"),"""{ "rows":[{"id":"original"}] }""");
    string dir=(string)profiles.GetMethod("Stage")!.Invoke(null,[root])!;
    Check(dir!=root && Active()==root,"staging isolated");
    try{ profiles.GetMethod("Select")!.Invoke(null,[root,dir]); }catch(System.Reflection.TargetInvocationException){}
    Check(Active()==root,"incomplete restore cannot be selected");
    Directory.CreateDirectory(Path.Combine(dir,"Tasks"));
    File.WriteAllText(Path.Combine(dir,"sessions.json"),"""{ "rows":[] }""");
    profiles.GetMethod("Select")!.Invoke(null,[root,dir]);
    Check(Active()==dir && File.ReadAllText(Path.Combine(root,"sessions.json")).Contains("original"),"switch never overwrites original profile");
    var api=typeof(SecretStore).Assembly.GetType("Vigil.CloudApi");
    Check(api!=null,"sync client available");
    bool Accept(string server) {
        try{api!.GetMethod("Validate")!.Invoke(null,[server]);return true;}
        catch(System.Reflection.TargetInvocationException){return false;}
    }
    Check(Accept("https://example.org") && Accept("http://127.0.0.1:5189"),"accept TLS origin and loopback");
    Check(!Accept("http://example.org") && !Accept("https://a:b@example.org") && !Accept("https://example.org/other"),"no credentials or non-TLS remote endpoints");
    var cfgBase=Path.Combine(root,"cfg-base"); var cfgRoot=Path.Combine(root,"cfg-root");
    Directory.CreateDirectory(cfgBase); Directory.CreateDirectory(cfgRoot);
    Check(CloudApi.ResolveServer(cfgRoot,cfgBase,"")=="http://127.0.0.1:5189","default loopback url when unconfigured");
    File.WriteAllText(Path.Combine(cfgBase,"sync-url.txt"),"# comment\nhttps://base.example.org/\n");
    Check(CloudApi.ResolveServer(cfgRoot,cfgBase,"")=="https://base.example.org","reads bundled sync-url.txt");
    File.WriteAllText(Path.Combine(cfgRoot,"sync-url.txt"),"http://insecure.example.org\n");
    Check(CloudApi.ResolveServer(cfgRoot,cfgBase,"")=="https://base.example.org","ignores invalid non-TLS sync-url.txt");
    File.WriteAllText(Path.Combine(cfgRoot,"sync-url.txt"),"https://user.example.org/\n");
    Check(CloudApi.ResolveServer(cfgRoot,cfgBase,"")=="https://user.example.org","user data dir sync-url.txt overrides bundled");
    Check(CloudApi.ResolveServer(cfgRoot,cfgBase,"https://env.example.org/")=="https://env.example.org","env var overrides sync-url.txt");
    Check(typeof(SecretStore).Assembly.GetType("Vigil.CloudWorkspace")!=null,"desktop sync coordinator available");
    await RoundTrip(root);
} finally {Directory.Delete(root,true);}

async Task RoundTrip(string baseDir){
    string RandomValue()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
    var code=RandomValue();
    var password=RandomValue();
    var code2=RandomValue();
    await using var app=syncserver::Program.Build(["--urls=http://127.0.0.1:0","--VIGIL_DB="+Path.Combine(baseDir,"test.sqlite"),
        "--VIGIL_USER1=alice","--VIGIL_USER2=bob","--VIGIL_CODE1="+code,"--VIGIL_CODE2="+code2]);
    await app.StartAsync();
    var origin=app.Urls.Single();
    string Make(string profile){
        var path=Path.Combine(baseDir,profile);
        Directory.CreateDirectory(Path.Combine(path,"Tasks"));
        return path;
    }
    var old=Make("old");var fresh=Make("new");var other=Make("other");
    string tasks(string dir)=>Path.Combine(dir,"Tasks");
    CloudWorkspace Open(string dir)=>new(dir,CloudProfiles.Resolve(dir),new SecretStore(CloudProfiles.Resolve(dir),true),origin);
    async Task<JsonNode> Run(CloudWorkspace client,string profile,string op,object? arg=null,string? file=null)
      =>JsonSerializer.SerializeToNode(await client.Run(op,JsonSerializer.SerializeToNode(arg)?.AsObject()??new(),tasks(CloudProfiles.Resolve(profile)),true,file))!;
    var a=Open(old);var b=Open(other);var n=Open(fresh);
    var seed=new{username="alice",password,code};
    await Run(a,old,"activate",seed);
    await Run(b,other,"activate",new{username="bob",password,code=code2});
    var key=(await Run(a,old,"generate"))["key"]!.ToString();
    var reminder="仅本人可见";
    File.WriteAllText(Path.Combine(old,"sessions.json"),JsonSerializer.Serialize(new{
        rows=new[]{new{id="r",start=1000000L,end=1060000L,spans=new object[][]{[1000000,1060000,"work"]},note=reminder,task="personal-only",privateOnly=true}},
        partner=new{enabled=true},presets=new[]{new{task="reading",plan=5}},
        cloud=new{customUrl="never transfer"}}));
    File.WriteAllText(Path.Combine(tasks(old),"笔记.md"),"user markdown");
    var pick=new {files=new[]{"笔记.md"},key,detailed=false};
    await Run(a,old,"enable",pick);
    a=Open(old);
    Check(a.Auto,"encrypted account state survives application restart");
    Check((await Run(a,old,"auto"))["head"]!.ToString()=="1","unmodified sync does not add versions");
    Check((await Run(b,other,"versions"))["head"]!.ToString()=="0","separate account sees empty history");
    var f=Path.Combine(baseDir,"personal.vigil");
    await Run(a,old,"export",pick,f);
    Check(!System.Text.Encoding.UTF8.GetString(File.ReadAllBytes(f)).Contains("personal-only"),"no archive plaintext");
    await Run(n,fresh,"login",seed);
    var version=1L;
    var preview=await Run(n,fresh,"preview",new{key,version});
    Check(preview["preview"]!["Tasks"]!.ToString()=="1","new device previews one task");
    Check(CloudProfiles.Resolve(fresh)==fresh && !n.Auto,"new device cannot auto-upload empty data");
    var original=Path.Combine(fresh,"sessions.json");
    File.WriteAllText(original,"{\"rows\":[],\"presets\":[]}");
    await Run(n,fresh,"restore",new{version,password});
    var restored=CloudProfiles.Resolve(fresh);
    Check(restored!=fresh && File.Exists(original),"new device preserves prior profile");
    var doc=JsonNode.Parse(File.ReadAllText(Path.Combine(restored,"sessions.json")))!;
    Check(doc["rows"]![0]!["note"]!.ToString()==reminder && doc["partner"]==null && doc["cloud"]==null &&
        File.ReadAllText(Path.Combine(tasks(restored),"笔记.md"))=="user markdown","full HTTP restore of private row and Markdown, no stale partner");
    try{await Run(a,old,"sync");throw new Exception("old writer accepted");}
    catch(CloudFault err) when(err.Status is 401 or 403){Check(!a.Auto,"old machine cannot overwrite");}
    n=Open(fresh);
    Check(!n.Auto,"restored profile needs explicit resume");
    await Run(n,fresh,"sync");
    Check(n.Auto,"new machine can resume uploads");
    var inviteCode=(await Run(n,fresh,"partner",new{method="POST",path="/v2/invites",body=new{nickname="Al"}}))["code"]!.ToString();
    var phrase=(await Run(b,other,"partner",new{method="POST",path="/v2/join",body=new{nickname="Bo",code=inviteCode}}))["phrase"]!.ToString();
    await Run(n,fresh,"partner",new{method="POST",path="/v2/approve",body=new{phrase}});
    await Run(b,other,"partner",new{method="POST",path="/v2/claim",body=new{}});
    await Run(n,fresh,"delete",new{password,confirm="删除个人云副本"});
    var afterDelete=JsonSerializer.SerializeToNode(n.State)!;
    Check(afterDelete["writer"]!.GetValue<bool>()==false && afterDelete["partnerAuthorized"]!.GetValue<bool>()==true,"deleting personal cloud demotes writer but keeps partner authorization");
    try{await Run(n,fresh,"sync");throw new Exception("deleted personal cloud accepted sync");}
    catch(CloudFault err) when(err.Status is 400 or 401 or 403){Check(!n.Auto,"old desktop sync blocked after personal cloud delete");}
    var snapAfterDelete=await Run(n,fresh,"partner",new{method="GET",path=$"/v2/snapshot?from={DateTime.UtcNow.AddHours(8):yyyy-MM-dd}&to={DateTime.UtcNow.AddHours(8):yyyy-MM-dd}"});
    Check(snapAfterDelete["peer"]!["nickname"]!.ToString()=="Bo","existing partner session remains usable after personal cloud delete");
    var offline=Make("offline");var x=Open(offline);
    await Run(x,offline,"inspectPackage",new {key},f);
    await Run(x,offline,"import");
    Check(CloudProfiles.Resolve(offline)!=offline,"offline package import completed without login");
    await app.StopAsync();
}
