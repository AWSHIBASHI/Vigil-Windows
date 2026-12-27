using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace Vigil;

sealed class CloudWorkspace {
    sealed record Local {
        public string Server {get;init;}="";
        public string Username {get;init;}="";
        public string Token {get;init;}="";
        public string Partner {get;init;}="";
        public string Key {get;init;}="";
        public bool Writer {get;init;}
        public bool Enabled {get;init;}
        public bool Paused {get;init;}
        public bool Detailed {get;init;}
        public string[] Files {get;init;}=[];
        public string Dir {get;init;}="";
        public long Head {get;init;}
        public long Last {get;init;}
        public bool AllTasks {get;init;}
    }

    const string Slot="personal.sync.v2";
    readonly CloudApi api;
    readonly SecretStore secrets;
    readonly string root,db;
    readonly SemaphoreSlim gate=new(1,1);
    readonly Vault vault;
    Local local;
    string? generated,confirmedPath;
    string notice="";
    long previewed=-1,previewHead=-1;
    string? previewKey;
    string actionId=Guid.NewGuid().ToString("N");
    public bool Switching {get;private set;}
    public bool Auto => local.Enabled && local.Writer && !local.Paused && local.Token!="" && !Switching;
    public object State => new {
        server=Server,username=local.Username,connected=local.Token!="",writer=local.Writer,
        partnerAuthorized=local.Partner!="",enabled=local.Enabled,paused=local.Paused,
        detailed=local.Detailed,last=local.Last,head=local.Head,notice,switching=Switching,
        hasKey=local.Key.Length!=0
    };
    string Server=>api.Origin.GetLeftPart(UriPartial.Authority);

    public CloudWorkspace(string root,string folder,SecretStore secrets,string server){
        this.root=root; this.db=Path.Combine(folder,"sessions.json"); this.secrets=secrets;
        api=new CloudApi(server);
        local=secrets.Has(Slot)?JsonSerializer.Deserialize<Local>(secrets.Get(Slot))??new():new();
        if(local.Server!=Server){
            if(local.Server!="") notice="服务地址已变更，旧凭证已隔离。";
            local=new Local {Server=Server};
        }
        vault=new Vault(Request);
    }

    void Update(Local next) {
        secrets.Set(Slot,JsonSerializer.Serialize(next));
        local=next;
    }
    Task<JsonObject> Request(string method,string path,object? body){
        if(local.Token=="")throw new CloudFault(401,"请先登录。");
        return api.Send(method,path,body,local.Token);
    }
    public static string Explain(Exception e)=>e switch{
        CloudFault or InvalidDataException => e.Message,
        CryptographicException=>"密钥不正确或资料校验失败，未覆盖本机数据。",
        IOException or UnauthorizedAccessException=>"无法读写资料，请检查可用空间和目录权限。",
        System.Net.Http.HttpRequestException or TaskCanceledException=>"服务暂不可达，已保留本机资料。",
        _=>"无法完成操作，请核对资料版本与连接后重试。"
    };
    static void Require(bool ok,string why){
        if(!ok)throw new CloudFault(400,why);
    }
    public async Task<object> Run(string op,JsonObject args,string dir,bool isDefault,string? file=null){
        await gate.WaitAsync();
        try{
            Require(!Switching,"资料已准备好，请重新打开应用。");
            return await Execute(op,args,dir,isDefault,file);
        }catch(Exception e){
            if(op is "auto" or "sync" or "enable"){
                notice=Explain(e);
                if(e is InvalidDataException or CryptographicException or CloudFault {Status:401 or 403 or 409 or 507})
                    Update(local with {Paused=true});
            }
            throw;
        }finally{gate.Release();}
    }
    async Task<JsonObject> Partner(JsonObject args) {
        var method=args["method"]!.ToString();
        var path=args["path"]!.ToString();
        Require(method is "POST" or "GET" or "PUT" or "DELETE","不支持的操作。");
        bool personal=path is "/v2/invites" or "/v2/preview" or "/v2/approve" or "/v2/join" or "/v2/claim";
        Require(personal || path=="/v2/pair" || Regex.IsMatch(path,@"^/v2/(me/(presence|(days|reactions)/\d{4}-\d\d-\d\d)|snapshot\?[a-zA-Z0-9=&%-]+)$"),"不支持的双人地址。");
        string token=personal?local.Token:local.Partner;
        if(token=="")throw new CloudFault(401,"请先登录或确认配对。");
        try{
            var res=await api.Send(method,path,args["body"],token);
            if(path is "/v2/approve" or "/v2/claim" && res["token"] is JsonNode issued)
                Update(local with {Partner=issued.ToString()});
            if(path=="/v2/pair" && method=="DELETE") Update(local with {Partner=""});
            res.Remove("token");
            return res;
        }catch(CloudFault ex) when(!personal && ex.Status==401){
            Update(local with {Partner=""}); throw;
        }
    }
    async Task<object> Execute(string op,JsonObject a,string dir,bool isDefault,string? file) {
        string Get(string k)=>a[k]?.ToString()??"";
        bool Flag(string k)=>a[k]?.GetValue<bool>()==true;
        long id=a["version"]?.GetValue<long>()??0;
        string password=Get("password"),username=Get("username").Trim().ToLowerInvariant(),code=Get("code").Trim();
        string key=Get("key").Trim();
        string[] ListFiles() => Directory.GetFiles(dir,"*.md",SearchOption.TopDirectoryOnly)
            .Where(f=>(File.GetAttributes(f)&FileAttributes.ReparsePoint)==0)
            .Select(f=>Path.GetFileName(f)).Order(StringComparer.OrdinalIgnoreCase).ToArray();
        string[] Selection(){
            var valid=ListFiles();
            var names=a["files"]?.Deserialize<string[]>()??[];
            Require(names.All(f=>valid.Contains(f,StringComparer.Ordinal)),"任务文件有变化，请重新预览。");
            return names.Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        }
        void EnsureDb(){
            if(!File.Exists(db)){
                using var f=new FileStream(db,FileMode.CreateNew,FileAccess.Write);
                f.Write("{\"rows\":[]}"u8);
            }
        }
        async Task<JsonObject> Versions()=>await Request("GET","/v2/personal/versions",null);
        async Task Takeover(long head){
            Require(password.Length>0,"请输入登录密码确认换机。");
            var take=await Request("POST","/v2/personal/takeover",new {baseVersion=head,password,requestId=actionId});
            Require(take["writer"]?.GetValue<bool>()==true,"未获得写入权限。");
            actionId=Guid.NewGuid().ToString("N");
            Update(local with {Writer=true,Partner="",Paused=true});
        }
        switch(op){
            case "state":return new {};
            case "partner":return await Partner(a);
            case "health":{
                var h=await api.Send("GET","/health",null);
                Require(h["service"]?.ToString()=="vigil-sync"&&h["protocol"]?.ToString()=="2","服务协议不匹配。");
                return new {};
            }
            case "activate":case "login":case "recover":{
                Require(local.Token=="","请先退出当前账号。");
                Require(local.Username==""||username==local.Username,"此资料属于另一账号。请使用独立的 Windows 用户资料。");
                Require(username!=""&&password.Length>=8&&password.Length<=256,"请输入账号与至少 8 位密码。");
                if(op=="recover")return await api.Send("POST","/v2/account/recover",new {username,password,code});
                var res=op=="activate"?await api.Send("POST","/v2/activate",new {username,password,code})
                    :await api.Send("POST","/v2/account/login",new {username,password});
                Update(local with {Username=username,Token=res["token"]!.ToString(),Partner="",
                    Writer=res["writer"]?.GetValue<bool>()==true,Paused=true});
                notice="";
                return new {recoveryCode=res["recoveryCode"]?.ToString()};
            }
            case "logout":{
                try{await Request("POST","/v2/account/logout",new {});}
                catch(CloudFault e) when(e.Status==401){}
                Update(new Local {Server=Server,Username=local.Username});
                generated=previewKey=confirmedPath=null; notice="";return new {};
            }
            case "list":{
                var files=ListFiles();
                var selected=dir==local.Dir?local.Files:isDefault?files:[];
                return new {files,selected,isDefault,dir,all=local.Dir==""?isDefault:local.AllTasks};
            }
            case "inspect":{
                EnsureDb();
                var files=Selection();
                var preview=Vault.Inspect(db,dir,files,Flag("detailed"));
                return new {preview};
            }
            case "generate":return new {key=generated=Vault.NewKey()};
            case "versions":{
                var v=await Versions();
                bool writer=v["writer"]!.GetValue<bool>();
                if(writer!=local.Writer)Update(local with {Writer=writer,Paused=true});
                return new {head=v["head"],versions=v["versions"]};
            }
            case "enable":{
                var names=Selection();
                EnsureDb();
                if(!local.Enabled){
                    Require(generated!=null && key==generated,"请重新输入刚才保存的完整恢复密钥。");
                    var versions=await Versions();
                    Require(versions["head"]!.GetValue<long>()==0,"云端已有资料。请先预览并恢复，避免覆盖原有记录。");
                    if(!local.Writer) await Takeover(0);
                }else Require(local.Writer,"请先完成换机接管。");
                Update(local with {Enabled=true,Paused=true,Dir=dir,Files=names,AllTasks=isDefault&&Flag("all"),
                    Detailed=Flag("detailed"),Key=local.Enabled?local.Key:key});
                generated=null;
                goto case "sync";
            }
            case "auto":case "sync":{
                if(op=="auto"&&!Auto)return new {};
                Require(local.Enabled&&local.Writer,"请先启用同步。");
                Require(Directory.Exists(dir)&&dir==local.Dir,"任务目录发生变化，请重新选择同步范围。");
                var files=local.Files;
                if(local.AllTasks)files=files.Union(ListFiles(),StringComparer.OrdinalIgnoreCase).ToArray();
                Require(File.Exists(db)&&files.All(f=>File.Exists(Path.Combine(dir,f))),"找不到已选资料。请检查任务目录并重新确认范围。");
                var head=await vault.UploadAsync(local.Key,local.Head,db,dir,files,local.Detailed,op!="auto"&&Flag("allowClear"));
                Update(local with {Files=files,Paused=false,Head=head,Last=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()});
                notice="";return new {head};
            }
            case "pause":Update(local with {Paused=true});return new {};
            case "delete":{
                Require(Get("confirm")=="删除个人云副本","请按提示确认。");
                await Request("DELETE","/v2/personal",new {password});
                Update(local with {Key="",Head=0,Last=0,Enabled=false,Writer=false,Paused=true,Dir="",Files=[]});
                previewKey=generated=null; notice="个人云副本已清除，本机账本仍保留。";return new {};
            }
            case "rewrap":{
                Require(local.Writer && local.Enabled && generated!=null && key==generated,"请确认新恢复密钥。");
                var head=await vault.RewrapAsync(local.Key,key,local.Head);
                Update(local with {Head=head,Key=key});
                previewKey=generated=null;return new {};
            }
            case "preview":{
                var v=await Versions();
                var preview=await vault.PreviewAsync(key,id);
                previewed=id;previewHead=v["head"]!.GetValue<long>();previewKey=key;
                return new {preview,head=previewHead};
            }
            case "export":{
                Require(file!=null&&key!="","请选择导出路径并提供密钥。");
                EnsureDb();
                VaultExport(key,dir,Selection(),Flag("detailed"),file!);
                return new {};
            }
            case "inspectPackage":{
                Require(file!=null,"未选择文件。");
                var preview=Vault.InspectPackage(key,file!);
                confirmedPath=file; previewKey=key;previewed=-1;
                return new {preview};
            }
            case "import":case "restore":{
                Require(previewKey!=null,"请先预览要恢复的版本。");
                var dest=CloudProfiles.Stage(root);
                bool online=op=="restore";
                if(online){
                    Require(previewed==id&&id>0,"请重新选择版本。");
                    await vault.RestoreAsync(previewKey!,id,dest);
                }else{
                    Require(confirmedPath!=null&&previewed==-1,"请重新选择加密包。");
                    vault.Import(previewKey!,confirmedPath!,dest);
                }
                CloudProfiles.Validate(dest);
                if(online){
                    await Takeover(previewHead);
                    var next=local with {Head=previewHead,Partner="",Enabled=true,Paused=true,Key=previewKey!,
                        Dir=Path.Combine(dest,"Tasks"),Files=Directory.GetFiles(Path.Combine(dest,"Tasks"),"*.md").Select(f=>Path.GetFileName(f)).ToArray(),
                        Detailed=false,AllTasks=false,Last=0};
                    new SecretStore(dest,true).Set(Slot,JsonSerializer.Serialize(next));
                    Update(new Local {Server=Server,Username=local.Username});
                }else if(local.Enabled) Update(local with {Paused=true});
                CloudProfiles.Select(root,dest);
                Switching=true;previewKey=null;
                return new {restart=true};
            }
            default:throw new CloudFault(400,"未知操作。");
        }
    }
    void VaultExport(string key,string dir,string[] files,bool detailed,string path) =>
        vault.Export(key,db,dir,files,detailed,path);
}
