using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Media;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;
using System.Reflection;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Microsoft.Win32;
using Forms=System.Windows.Forms;
namespace Vigil;

public partial class App : Application {
    Mutex? gate;
    protected override async void OnStartup(StartupEventArgs e) {
        base.OnStartup(e);
        try {
            if(e.Args.Contains("--self-test")){
                RunSelfTest();
                Shutdown();return;
            }
            if(e.Args.Contains("--check-model")){
                string result;
                try {var model=(await LocalVision.Models()).First();result=model+" "+await LocalVision.Judge(model,"整理访谈结果",true,CancellationToken.None)+"\n"+await LocalVision.Reflect(model,"任务：整理访谈结果。预计25分钟，实际18分钟，本人认为有进展。",CancellationToken.None);}
                catch(Exception err){result=err.Message;}
                File.WriteAllText("model-check.txt",result);
                Shutdown();return;
            }
            bool check=e.Args.Contains("--verify");
            bool startTray=e.Args.Contains("--tray")&&!check;
            if(!check){
                gate=new Mutex(true,"Local\\VigilCompanionDevDesktop01",out bool created);
                if(!created){EventWaitHandle.OpenExisting("Local\\VigilCompanionDevShow01").Set();Shutdown();return;}
            }
            var shell=new Shell(check,startTray);
            MainWindow=shell;
            if(startTray){
                shell.ShowInTaskbar=false;
                shell.WindowState=WindowState.Minimized;
                shell.Show();
                shell.Hide();
                shell.ShowInTaskbar=true;
                shell.WindowState=WindowState.Normal;
            } else {
                shell.Show();
            }
        }catch(Exception ex){ MessageBox.Show(ex.Message,"Vigil");Shutdown(); }
    }
    static void RunSelfTest(){
        int passed=0;
        void Assert(bool cond,string msg){if(!cond)throw new Exception("SelfTest failed: "+msg);passed++;}
        var tmpDir=Path.Combine(Path.GetTempPath(),"vigil-selftest-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(tmpDir);
        try{
            var s1=new SecretStore(tmpDir,persist:true);
            s1.Set("siliconflow","sk-test-1234567890abcd");
            var rawBytes=File.ReadAllBytes(Path.Combine(tmpDir,"secrets.dat"));
            Assert(!System.Text.Encoding.UTF8.GetString(rawBytes).Contains("sk-test-1234567890abcd"),"Key must be encrypted on disk");
            var s2=new SecretStore(tmpDir,persist:true);
            Assert(s2.Get("siliconflow")=="sk-test-1234567890abcd","DPAPI roundtrip");
            Assert(SecretStore.Mask("sk-test-1234567890abcd")=="sk-t••••abcd","Mask format");
            s2.Set("siliconflow","");
            Assert(!s2.Has("siliconflow"),"Clear key");

            var j1=VisionEngine.ParseJudgment("{\"level\":\"related\",\"activity\":\"阅读眼动文献PDF\"}");
            Assert(j1.Level=="related"&&j1.Activity=="阅读眼动文献PDF","ParseJudgment full JSON");
            var j2=VisionEngine.ParseJudgment("```json\n{\"level\":\"away\"}\n```");
            Assert(j2.Level=="away"&&j2.Activity=="","ParseJudgment fenced fallback");
            Assert(VisionEngine.ParseLevel("结果如下：{\"level\":\"unknown\"}")=="unknown","Prefixed JSON");

            Assert(ScreenGuard.IsAmbiguousWindow(new WindowSnapshot(new IntPtr(1),100,"SystemSettings","设置")),"SystemSettings quiet");
            Assert(ScreenGuard.IsAmbiguousWindow(new WindowSnapshot(new IntPtr(2),101,"msedge","新标签页 - Microsoft Edge")),"New tab quiet");
            Assert(ScreenGuard.IsAmbiguousWindow(new WindowSnapshot(new IntPtr(3),102,"WINWORD","")),"Empty title quiet");
            Assert(!ScreenGuard.IsAmbiguousWindow(new WindowSnapshot(new IntPtr(4),103,"WINWORD","访谈研究报告.docx - Word")),"Real work window allowed");
            Assert(LocalVision.FriendlyAppName("WINWORD")=="Word","Friendly app name");

            var f1=LocalVision.Capture(sample:true);
            var f2=LocalVision.Capture(sample:true);
            Assert(LocalVision.Hamming(f1.DHash,f2.DHash)==0,"Identical sample dHash distance 0");

            var sf=VisionEngine.GetPreset("siliconflow");
            Assert(!VisionEngine.ShouldSendDisableThinking(sf,"Qwen/Qwen3-VL-8B-Instruct"),"Instruct model must not send enable_thinking");
            Assert(VisionEngine.ShouldSendDisableThinking(sf,"Qwen/Qwen3.5-9B"),"Hybrid Qwen3.5 model should send enable_thinking=false");

            DiagTests.Run(tmpDir,Assert);

            // v0.4 TaskStore & DecomposeTasks 自检
            var taskDir=Path.Combine(tmpDir,"Tasks");
            var ts=new TaskStore(taskDir);

            // 1) 旧 TaskNotes 文件兼容读取（无 id/level/parent，status: open），且不得擅自修改原文件
            var legacyRaw="---\nstatus: open\npriority: high\ncontexts:\n  - 电脑\nprojects:\n  - Paper4\ntimeEstimate: 240\ntags:\n  - task\n  - 论文\neisenhower: Q1\ntimeOfDay: 下午\nmentalEffort: 4\ntasknotes_manual_order: abc123xyz\n---\n\n用户手写笔记第一行。\n第二行保留。\n";
            var legacyPath=Path.Combine(taskDir,"旧格式任务测试.md");
            File.WriteAllText(legacyPath,legacyRaw,new System.Text.UTF8Encoding(false));
            var loaded1=ts.LoadAll();
            Assert(loaded1.Count==1&&loaded1[0].Status=="planning"&&loaded1[0].IsLegacy,"Legacy open->planning load");
            Assert(File.ReadAllText(legacyPath)==legacyRaw,"Legacy file untouched on read");
            Assert(loaded1[0].ExtraKeys.Contains("eisenhower")&&loaded1[0].ExtraKeys.Contains("tasknotes_manual_order"),"Extra keys detected");

            // 2) 编辑与日志回写：未知 YAML 键和手写正文 100% 无损保留 + 幂等追加与 timeSpent 累加
            var legacyId=loaded1[0].Id;
            var startMs=new DateTimeOffset(2026,12,25,21,30,0,TimeSpan.FromHours(8)).ToUnixTimeMilliseconds();
            var endMs=new DateTimeOffset(2026,12,25,21,55,0,TimeSpan.FromHours(8)).ToUnixTimeMilliseconds();
            var (logged1,afterLog1)=ts.LogSession(new TaskLogRequest(legacyId,"sess_1",startMs,endMs,25,"Zotero 18分 / Obsidian 7分","阅读眼动文献摘要"));
            Assert(logged1&&afterLog1!=null&&afterLog1.TimeSpent==25,"LogSession accumulates timeSpent");
            var (loggedDup,_)=ts.LogSession(new TaskLogRequest(legacyId,"sess_1",startMs,endMs,25,"Zotero 18分 / Obsidian 7分","阅读眼动文献摘要"));
            Assert(!loggedDup,"LogSession same sessionId idempotent");
            // 新实例化 TaskStore 验证跨重启幂等
            var ts2=new TaskStore(taskDir);
            var (loggedDup2,_)=ts2.LogSession(new TaskLogRequest(legacyId,"sess_other",startMs,endMs,25,"Zotero 18分 / Obsidian 7分","阅读眼动文献摘要"));
            Assert(!loggedDup2,"LogSession identical entry cross-restart idempotent");
            var rawAfterLog=File.ReadAllText(legacyPath);
            Assert(rawAfterLog.Contains("eisenhower: Q1")&&rawAfterLog.Contains("tasknotes_manual_order: abc123xyz")&&rawAfterLog.Contains("priority: high")&&rawAfterLog.Contains("- 电脑")&&rawAfterLog.Contains("timeOfDay: 下午"),"Unknown YAML preserved 100%");
            Assert(rawAfterLog.Contains("用户手写笔记第一行。\n第二行保留。"),"Handwritten body preserved 100%");
            Assert(rawAfterLog.Contains(TaskStore.LogStartMarker)&&rawAfterLog.Contains(TaskStore.LogEndMarker)&&rawAfterLog.Contains("Zotero 18分 / Obsidian 7分"),"Protected log block appended");

            // 第二次不同会话追加累加到 35
            var endMs2=new DateTimeOffset(2026,12,25,22,10,0,TimeSpan.FromHours(8)).ToUnixTimeMilliseconds();
            var (logged2,afterLog2)=ts2.LogSession(new TaskLogRequest(legacyId,"sess_2",endMs,endMs2,10,"Obsidian 10分","整理指标表"));
            Assert(logged2&&afterLog2!=null&&afterLog2.TimeSpent==35&&afterLog2.Logs.Count==2,"Second session appends and accumulates");

            // 3) 非法文件名过滤与防重名碰撞
            Assert(TaskStore.SanitizeFileName("Paper3: 读/写*测试?\"<>|")=="Paper3 读 写 测试","Sanitize invalid Windows chars");
            Assert(TaskStore.SanitizeFileName("CON")=="_CON","Reserved Windows device name guarded");
            var dup1=ts2.SaveTask(new TaskNode{Title="重名测试:任务",Level="goal",Status="in-progress"});
            var dup2=ts2.SaveTask(new TaskNode{Title="重名测试:任务",Level="action",Status="planning",ParentId=dup1.Id});
            Assert(dup1.FileName!=dup2.FileName&&dup2.FileName.Contains("(2)"),"Collision avoidance suffix");

            // 4) DecomposeTasks JSON 解析（含 Markdown 代码块包裹）
            var fenced="这是为你整理的草稿：\n```json\n{\"items\":[{\"tempId\":\"g1\",\"title\":\"申博推进\",\"level\":\"goal\",\"horizon\":\"long\",\"timeEstimate\":1200,\"mentalEffort\":3},{\"tempId\":\"a1\",\"title\":\"精读引言\",\"level\":\"action\",\"parentTempId\":\"g1\",\"timeEstimate\":30,\"firstStep\":\"打开PDF读前两段\",\"mentalEffort\":2}]}\n```";
            var draft=VisionEngine.ParseDecomposeDraft(fenced);
            Assert(draft.Count==2&&draft[0].Level=="goal"&&draft[1].ParentTempId=="g1"&&draft[1].FirstStep=="打开PDF读前两段","ParseDecomposeDraft fenced JSON");

            // 5) v0.5 PartnerSync 加密邀请口令、鉴权哈希与 SecretStore 伴侣密钥自检
            var testRoomId=PartnerSync.NewRoomId();
            var testRoomSecret=PartnerSync.NewRoomSecret();
            var testApiKey="sk-partner-secret-9876543210xyz";
            Assert(testRoomId.StartsWith("r_")&&testRoomId.Length==14,"NewRoomId format");
            Assert(testRoomSecret.Length==64&&testRoomSecret.All(c=>(c>='0'&&c<='9')||(c>='a'&&c<='f')),"NewRoomSecret 64-char lower hex");

            var inviteIn=new InvitePayload(
                1,
                "https://vigil-relay.example.workers.dev/",
                testRoomId,
                testRoomSecret,
                "小林",
                "阿梨",
                true,
                "siliconflow",
                "Qwen/Qwen3-VL-8B-Instruct",
                "",
                true,
                testApiKey);
            var inviteCode=PartnerSync.CreateInvite(inviteIn,"4829");
            Assert(inviteCode.StartsWith(PartnerSync.InvitePrefix)&&!inviteCode.Contains(testApiKey)&&!inviteCode.Contains(testRoomSecret),"Invite ciphertext must not leak plaintext API key or roomSecret");

            var inviteOut=PartnerSync.DecryptInvite(inviteCode[..12]+"\n "+inviteCode[12..],"4829");
            Assert(inviteOut.RoomId==testRoomId
                &&inviteOut.RoomSecret==testRoomSecret
                &&inviteOut.RelayUrl=="https://vigil-relay.example.workers.dev"
                &&inviteOut.HostNickname=="小林"
                &&inviteOut.GuestNickname=="阿梨"
                &&inviteOut.IncludeCloud
                &&inviteOut.CloudProvider=="siliconflow"
                &&inviteOut.CloudModel=="Qwen/Qwen3-VL-8B-Instruct"
                &&inviteOut.CloudDirectDomestic
                &&inviteOut.CloudApiKey==testApiKey,"DecryptInvite roundtrip with correct passphrase");

            bool wrongPassBlocked=false;
            try{PartnerSync.DecryptInvite(inviteCode,"9999");}
            catch(InvalidDataException ex){wrongPassBlocked=ex.Message.Contains("暗号不正确");}
            Assert(wrongPassBlocked,"DecryptInvite rejects wrong passphrase");

            var auth1=PartnerSync.ComputeRoomAuth(testRoomId,testRoomSecret);
            var auth2=PartnerSync.ComputeRoomAuth(testRoomId,testRoomSecret);
            Assert(auth1.Length==64&&auth1==auth2&&auth1.All(c=>(c>='0'&&c<='9')||(c>='a'&&c<='f')),"ComputeRoomAuth deterministic 64-char lower hex");

            s1.Set("partner_room_secret",testRoomSecret);
            var rawPartnerBytes=File.ReadAllBytes(Path.Combine(tmpDir,"secrets.dat"));
            Assert(!System.Text.Encoding.UTF8.GetString(rawPartnerBytes).Contains(testRoomSecret),"partner_room_secret encrypted on disk");
            var s3=new SecretStore(tmpDir,persist:true);
            Assert(s3.Get("partner_room_secret")==testRoomSecret,"SecretStore partner_room_secret DPAPI roundtrip");
            s3.Set("partner_room_secret","");
            Assert(!s3.Has("partner_room_secret"),"SecretStore clear partner_room_secret");

            File.WriteAllText("self-test.txt",$"PASS {passed}/{passed}");
        } finally {
            try{Directory.Delete(tmpDir,true);}catch{}
        }
    }
}
partial class Shell:Window {
    const string RunKeyPath=@"Software\Microsoft\Windows\CurrentVersion\Run";
    const string RunValueName="VigilCompanionDev";
    readonly bool verify;
    readonly string folder,db;
    readonly SecretStore secrets;
    readonly DiagLog diag;
    readonly TaskStore tasks;
    readonly ScreenGuard guard=new();
    readonly WebView2 web=new();
    readonly Island island;
    readonly Forms.NotifyIcon tray;
    readonly DispatcherTimer pulse=new(){Interval=TimeSpan.FromMilliseconds(500)};
    readonly EventWaitHandle? reveal;
    bool ready,active,locked,quitting;
    string[] models=Array.Empty<string>();
    CancellationTokenSource? request,reflection,testing,decomposing,summarizing,partnerTesting,partnerSyncing;
    string? permit;
    DateTime lastTick=DateTime.UtcNow;
    static Stream Resource(string name)=>Assembly.GetExecutingAssembly().GetManifestResourceStream("Vigil."+name)!;
    static string Asset(string name){using var s=new StreamReader(Resource("ui."+name));return s.ReadToEnd();}
    public Shell(bool check,bool startTray=false){
        verify=check;
        var root=verify?Path.GetFullPath("artifacts"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VigilCompanionDev");
        folder=verify?root:CloudProfiles.Resolve(root);
        Directory.CreateDirectory(folder);db=Path.Combine(folder,"sessions.json");
        diag=new DiagLog(folder,persist:!verify);
        diag.Event(Area.系统,Topic.应用启动);
        try{
            secrets=new SecretStore(folder,persist:!verify);
            if(!verify)cloud=new CloudWorkspace(root,folder,secrets,CloudApi.ResolveServer(root,AppContext.BaseDirectory));
            diag.Event(Area.配置,Topic.加载配置);
        }catch(Exception ex){
            diag.Event(Area.配置,Topic.加载配置,ex);
            diag.Pending.Wait(250);
            throw;
        }
        tasks=new TaskStore(Path.Combine(folder,"Tasks"));
        if(verify)tasks.SeedVerifySamples();
        var area=SystemParameters.WorkArea;
        Title="Vigil Dev  ·  开发版";Width=Math.Min(1140,area.Width);Height=Math.Min(790,area.Height);
        MinWidth=Math.Min(880,area.Width);MinHeight=Math.Min(612,area.Height);
        WindowStartupLocation=WindowStartupLocation.CenterScreen;
        ResizeMode=ResizeMode.CanResize;
        UseLayoutRounding=true;
        HorizontalContentAlignment=HorizontalAlignment.Stretch;
        VerticalContentAlignment=VerticalAlignment.Stretch;
        if(verify)ShowActivated=false;
        Background=new SolidColorBrush(Color.FromRgb(247,249,246));Content=web;
        using var ico=new System.Drawing.Icon(Resource("vigil.ico"));
        Icon=Imaging.CreateBitmapSourceFromHIcon(ico.Handle,Int32Rect.Empty,System.Windows.Media.Imaging.BitmapSizeOptions.FromEmptyOptions());
        island=new Island(Action); if(verify){island.Topmost=false;island.Opacity=0;}
        tray=new Forms.NotifyIcon{Icon=(System.Drawing.Icon)ico.Clone(),Text="Vigil Dev · 开发版",Visible=!verify,ContextMenuStrip=new Forms.ContextMenuStrip()};
        tray.DoubleClick+=(_,_)=>Open();
        tray.ContextMenuStrip.Items.Add("打开 Vigil Dev",null,(_,_)=>Open());
        tray.ContextMenuStrip.Items.Add("暂停 / 继续",null,(_,_)=>Action("pause"));
        tray.ContextMenuStrip.Items.Add("停止 AI 观察",null,(_,_)=>Action("mute"));
        tray.ContextMenuStrip.Items.Add("结束任务",null,(_,_)=>Action("end"));
        tray.ContextMenuStrip.Items.Add("退出 Vigil Dev",null,(_,_)=>{quitting=true;Close();});
        if(!verify)reveal=new EventWaitHandle(false,EventResetMode.AutoReset,"Local\\VigilCompanionDevShow01");
        Loaded+=async(_,_)=>{try{await Init();}catch(Exception ex){Fail(ex);}};
        Closing+=(_,e)=>{
            if(active&&!quitting&&!verify){e.Cancel=true;Hide();tray.ShowBalloonTip(2200,"Vigil Dev 正在计时","双击托盘图标返回，右键可结束或退出。",Forms.ToolTipIcon.Info);return;}
            ready=false;StopVision();reflection?.Cancel();testing?.Cancel();decomposing?.Cancel();summarizing?.Cancel();partnerTesting?.Cancel();partnerSyncing?.Cancel();pulse.Stop();SystemEvents.SessionSwitch-=Session;
            diag.Event(Area.系统,Topic.应用退出);
            diag.Pending.Wait(250);
            tray.Dispose();island.Close();web.Dispose();reveal?.Dispose();
        };
        SystemEvents.SessionSwitch+=Session;
        if(startTray&&!verify)tray.ShowBalloonTip(1800,"Vigil Dev 已就绪","已静默驻留系统托盘，双击图标即可开始专注。",Forms.ToolTipIcon.None);
    }
    static bool GetAutoStart(){
        try{using var k=Registry.CurrentUser.OpenSubKey(RunKeyPath,false);return k?.GetValue(RunValueName)!=null;}
        catch{return false;}
    }
    static bool SetAutoStart(bool enable){
        try{
            using var k=Registry.CurrentUser.OpenSubKey(RunKeyPath,true)??Registry.CurrentUser.CreateSubKey(RunKeyPath);
            if(enable){
                var exe=Environment.ProcessPath;
                if(string.IsNullOrWhiteSpace(exe))return false;
                k.SetValue(RunValueName,$"\"{exe}\" --tray");
            }else k.DeleteValue(RunValueName,false);
            return true;
        }catch{return false;}
    }
    void Fail(Exception ex){
        diag.Event(Area.系统,Topic.应用退出,ex);
        if(verify) File.WriteAllText(Path.Combine(folder,"error.txt"),ex.ToString());
        else MessageBox.Show("无法启动。请检查 WebView2 和数据文件。\n"+ex.Message,"Vigil");
        quitting=true;Close();
    }
    void Session(object sender,SessionSwitchEventArgs e){
        Dispatcher.BeginInvoke(()=>{if(e.Reason==SessionSwitchReason.SessionLock){locked=true;StopVision();Send(new{type="lock"});}
            if(e.Reason==SessionSwitchReason.SessionUnlock)locked=false;});
    }
    void StopVision(){permit=null;request?.Cancel();request=null;guard.Reset();}
    void Open(){Show();if(WindowState==WindowState.Minimized)WindowState=WindowState.Normal;Activate();}
    void Action(string a){
        if(a=="open"){Open();return;}
        if(!active)return;
        if(a=="divert")Open();
        Send(new{type="action",action=a});
    }
    void Send(object msg){if(ready&&web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(msg));}
    object PresetsPayload()=>VisionEngine.Presets.Select(p=>new{
        id=p.Id,name=p.Name,baseUrl=p.BaseUrl,isDomestic=p.IsDomestic,note=p.Note,
        models=p.Models.Select(m=>new{id=m.Id,label=m.Label,hint=m.Hint}).ToArray()
    }).ToArray();
    EngineRequest ParseEngine(JsonElement d){
        string Get(string k,string fallback="")=>d.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.String?(v.GetString()??fallback):fallback;
        bool Bool(string k,bool fallback=true)=>d.TryGetProperty(k,out var v)&&(v.ValueKind==JsonValueKind.True||v.ValueKind==JsonValueKind.False)?v.GetBoolean():fallback;
        return new EngineRequest(
            Get("engine","local"),
            Get("model",""),
            Get("provider","siliconflow"),
            Get("cloudModel",""),
            Get("customUrl",""),
            Bool("directDomestic",true));
    }
    async Task Init(){
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(folder,"View"));
        await web.EnsureCoreWebView2Async(env);
        var c=web.CoreWebView2;
        c.Settings.AreDevToolsEnabled=false;c.Settings.AreDefaultContextMenusEnabled=false;c.Settings.AreBrowserAcceleratorKeysEnabled=false;c.Settings.IsZoomControlEnabled=false;
        c.Settings.IsStatusBarEnabled=false;
        c.NewWindowRequested+=(_,e)=>e.Handled=true;
        c.NavigationStarting+=(_,e)=>{if(ready)e.Cancel=true;};
        c.WebMessageReceived+=async(_,e)=>{try{await Handle(e.WebMessageAsJson);}catch(Exception ex){Fail(ex);}};
        c.ProcessFailed+=(_,e)=>{if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)Fail(new Exception("界面已停止，请重新打开 Vigil。"));};
        pulse.Tick+=(_,_)=>{
            if(reveal?.WaitOne(0)==true)Open();
            if(!ready)return;
            ScheduleCloudCheck();
            var now=DateTime.UtcNow;
            if((now-lastTick).TotalSeconds>12){StopVision();Send(new{type="lock"});}
            lastTick=now;
            string appName="";
            bool isSelf=IsActive;
            if(active&&!locked){
                var snap=guard.ObserveForeground(now);
                if(snap.Handle==IntPtr.Zero||snap.ProcessId==Environment.ProcessId)isSelf=true;
                else appName=LocalVision.FriendlyAppName(snap.ProcessName);
            }else{
                isSelf=LocalVision.Self()||IsActive;
            }
            Send(new{type="tick",idle=LocalVision.Idle(),self=isSelf,locked,app=appName});
        };
        void FocusVisibility()=>Send(new{type="focusVisibility",visible=IsVisible&&WindowState!=WindowState.Minimized});
        IsVisibleChanged+=(_,_)=>FocusVisibility();
        StateChanged+=(_,_)=>FocusVisibility();
        var html=Asset("index.html").Replace("/*STYLE*/",Asset("style.css")+"\n"+Asset("cloud.css")+"\n"+Asset("runtime.css")+"\n"+Asset("focus.css"))
            .Replace("/*CORE*/",Asset("core.js")).Replace("/*CLOUD*/",Asset("cloud.js"))
            .Replace("/*PARTNER*/",Asset("partner-v2.js")).Replace("/*APP*/",Asset("runtime.js")+"\n"+Asset("timeline.js")+"\n"+Asset("focus.js")+"\n"+Asset("app.js"));
        c.NavigateToString(html);
    }
    async Task Handle(string json){
        using var doc=JsonDocument.Parse(json);
        var d=doc.RootElement;
        string S(string k)=>d.GetProperty(k).GetString()!;
        static string OptS(JsonElement el,string k,string fb="")=>el.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.String?(v.GetString()??fb):fb;
        static int OptI(JsonElement el,string k,int fb=0){
            if(!el.TryGetProperty(k,out var v))return fb;
            if(v.ValueKind==JsonValueKind.Number&&v.TryGetInt32(out var n))return n;
            if(v.ValueKind==JsonValueKind.String&&int.TryParse(v.GetString(),out var n2))return n2;
            return fb;
        }
        static bool OptB(JsonElement el,string k,bool fb=false){
            if(!el.TryGetProperty(k,out var v))return fb;
            if(v.ValueKind==JsonValueKind.True)return true;
            if(v.ValueKind==JsonValueKind.False)return false;
            return fb;
        }
        void SendTasks(string? savedId=null,int? batchCount=null){
            diag.Event(Area.存储,Topic.处理任务文件);
            Send(new{type="tasks",dir=tasks.DirectoryPath,isDefault=tasks.IsDefaultDirectory,tasks=tasks.LoadAll(),savedId,batchCount});
        }
        // Old v1 invites could contain AI credentials. Only v2 goes on the wire.
        if(S("type").StartsWith("partner",StringComparison.Ordinal))return;
        switch(S("type")){
            case "cloudCommand":
                await HandleCloud(d);break;
            case "init":
                ready=true;
                try {
                var state=File.Exists(db)&&!verify?File.ReadAllText(db):"";
                if(state!=""){
                    using var chk=JsonDocument.Parse(state);
                    if(!chk.RootElement.TryGetProperty("rows",out _))throw new InvalidDataException("记录格式错误");
                    if(!verify&&chk.RootElement.TryGetProperty("prefs",out var pr)&&pr.ValueKind==JsonValueKind.Object){
                        if(pr.TryGetProperty("taskDir",out var td)&&td.ValueKind==JsonValueKind.String){
                            var customDir=td.GetString()??"";
                            if(!string.IsNullOrWhiteSpace(customDir)&&Directory.Exists(customDir)){
                                try{tasks.SetDirectory(customDir);}catch{}
                            }
                        }
                        if(pr.TryGetProperty("diagDetails",out var dd)&&dd.ValueKind is JsonValueKind.True or JsonValueKind.False){
                            diag.DetailsEnabled=dd.GetBoolean();
                        }
                    }
                }
                Send(new{type="cloudState",state=cloud?.State});
                Send(new{type="init",state,verify,presets=PresetsPayload(),keys=secrets.Summaries(VisionEngine.ProviderIds),autoStart=verify?false:GetAutoStart(),tasks=tasks.LoadAll(),taskDir=tasks.DirectoryPath,taskDirDefault=tasks.IsDefaultDirectory});
                diag.Event(Area.存储,Topic.读取本机资料);
                }catch(Exception ex){diag.Event(Area.存储,Topic.读取本机资料,ex);throw;}
                // 验收使用合成时段，不轮询桌面活动或模型服务。
                if(verify)_=Verify();
                else {pulse.Start();diag.Event(Area.系统,Topic.后台服务就绪);await LoadModels();}
                break;
            case "loadTasks":
                SendTasks();
                break;
            case "openTaskDir":
                Directory.CreateDirectory(tasks.DirectoryPath);
                if(!verify)Process.Start(new ProcessStartInfo("explorer.exe",tasks.DirectoryPath){UseShellExecute=true});
                break;
            case "pickTaskDir":
                if(verify){Send(new{type="taskDirPicked",dir=tasks.DirectoryPath,isDefault=tasks.IsDefaultDirectory,tasks=tasks.LoadAll(),legacyCount=1});break;}
                using(var dlg=new Forms.FolderBrowserDialog{Description="选择存放任务 Markdown（.md）文件的本地文件夹",UseDescriptionForTitle=true,SelectedPath=tasks.DirectoryPath,ShowNewFolderButton=true}){
                    if(dlg.ShowDialog()==Forms.DialogResult.OK&&!string.IsNullOrWhiteSpace(dlg.SelectedPath)){
                        try{
                            tasks.SetDirectory(dlg.SelectedPath);
                            var loaded=tasks.LoadAll();
                            Send(new{type="taskDirPicked",dir=tasks.DirectoryPath,isDefault=tasks.IsDefaultDirectory,tasks=loaded,legacyCount=loaded.Count(x=>x.IsLegacy)});
                        }catch(Exception ex){
                            diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="无法切换到所选目录："+ex.Message});
                        }
                    }
                }
                break;
            case "resetTaskDir":
                if(!verify)tasks.SetDirectory(null);
                var defLoaded=tasks.LoadAll();
                Send(new{type="taskDirPicked",dir=tasks.DirectoryPath,isDefault=tasks.IsDefaultDirectory,tasks=defLoaded,legacyCount=defLoaded.Count(x=>x.IsLegacy)});
                break;
            case "saveTask":
                try{
                    var tEl=d.GetProperty("task");
                    var projs=new List<string>();
                    if(tEl.TryGetProperty("projects",out var pArr)&&pArr.ValueKind==JsonValueKind.Array){
                        foreach(var pe in pArr.EnumerateArray())if(pe.ValueKind==JsonValueKind.String)projs.Add(pe.GetString()??"");
                    }
                    var node=new TaskNode{
                        Id=OptS(tEl,"id"),
                        FileName=OptS(tEl,"fileName"),
                        Title=OptS(tEl,"title"),
                        Level=OptS(tEl,"level","action"),
                        Horizon=OptS(tEl,"horizon"),
                        Parent=OptS(tEl,"parent"),
                        ParentId=OptS(tEl,"parentId"),
                        Status=OptS(tEl,"status","planning"),
                        FirstStep=OptS(tEl,"firstStep"),
                        Criteria=OptS(tEl,"criteria"),
                        TimeEstimate=OptI(tEl,"timeEstimate"),
                        TimeSpent=OptI(tEl,"timeSpent"),
                        Scheduled=OptS(tEl,"scheduled"),
                        Due=OptS(tEl,"due"),
                        Projects=projs,
                        MentalEffort=OptI(tEl,"mentalEffort"),
                        Recurrence=OptS(tEl,"recurrence"),
                        Notes=OptS(tEl,"notes")
                    };
                    bool updateNotes=!d.TryGetProperty("updateNotes",out var un)||un.ValueKind!=JsonValueKind.False;
                    var saved=tasks.SaveTask(node,updateNotes);
                    SendTasks(savedId:saved.Id);
                }catch(Exception ex){
                    diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="保存任务 Markdown 失败："+ex.Message});
                }
                break;
            case "setTaskStatus":
                try{
                    tasks.SetStatus(S("id"),S("status"));
                    SendTasks();
                }catch(Exception ex){
                    diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="更新任务状态失败："+ex.Message});
                }
                break;
            case "deleteTask":
                try{
                    tasks.DeleteTask(S("id"));
                    SendTasks();
                }catch(Exception ex){
                    diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="删除任务失败："+ex.Message});
                }
                break;
            case "saveTasksBatch":
                try{
                    var list=new List<TaskBatchDraft>();
                    foreach(var el in d.GetProperty("items").EnumerateArray()){
                        list.Add(new TaskBatchDraft(
                            OptS(el,"tempId"),OptS(el,"title"),OptS(el,"level","action"),OptS(el,"horizon"),
                            OptS(el,"parentTempId"),OptS(el,"parentId"),OptI(el,"timeEstimate"),
                            OptS(el,"firstStep"),OptS(el,"criteria"),OptI(el,"mentalEffort",2),
                            OptS(el,"scheduled"),OptS(el,"due")));
                    }
                    var created=tasks.SaveBatch(list);
                    SendTasks(batchCount:created.Count);
                }catch(Exception ex){
                    diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="批量写入 Markdown 失败："+ex.Message});
                }
                break;
            case "logTaskSession":
                try{
                    long startMs=d.GetProperty("start").GetInt64();
                    long endMs=d.GetProperty("end").GetInt64();
                    int mins=OptI(d,"minutes");
                    var req=new TaskLogRequest(S("taskId"),OptS(d,"sessionId"),startMs,endMs,mins,OptS(d,"appsSummary"),OptS(d,"activitySummary"));
                    var (updated,_)=tasks.LogSession(req);
                    diag.Event(Area.存储,Topic.处理任务文件);
                    Send(new{type="taskLogged",updated,taskId=req.TaskId,minutes=mins,tasks=tasks.LoadAll()});
                }catch(Exception ex){
                    diag.Event(Area.存储,Topic.处理任务文件,ex);
                    Send(new{type="taskError",message="专注时长回写 Markdown 失败："+ex.Message});
                }
                break;
            case "cancelDecompose":
                decomposing?.Cancel();
                break;
            case "decomposeTasks":
                var decId=S("id");
                var rawText=OptS(d,"rawText");
                if(verify){
                    var demoItems=new List<TaskBatchDraft>{
                        new("d1","推进 Paper3 实证分析与初稿","milestone","mid","","t_demo_phd",600,"打开实验数据表检查变量命名","完成结果小节文字与 2 张核心图",3,DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),DateTime.Now.AddDays(14).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture)),
                        new("d2","复核眼动注视指标清洗脚本","action","short","d1","",30,"打开 R 脚本先跑通前 10 行并看输出","确认无缺失被试编码",2,DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),""),
                        new("d3","起草方法小节 300 字骨架","action","short","d1","",40,"写下被试、仪器与实验流程 3 个小标题","完成方法小节初稿",2,DateTime.Now.AddDays(1).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),""),
                        new("d4","整理 3 分钟英文研究陈述稿","action","short","","t_demo_oral",20,"列出研究问题与核心发现的 3 句英文要点","能够脱稿顺畅念完",1,DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),"")
                    };
                    Send(new{type="decomposeResult",id=decId,ok=true,items=demoItems,error=""});
                    break;
                }
                var dcfg=ParseEngine(d);
                bool canDec=dcfg.Engine=="cloud"
                    ?(secrets.Has(dcfg.Provider)&&!string.IsNullOrWhiteSpace(dcfg.CloudModel))
                    :models.Contains(dcfg.LocalModel);
                if(!canDec){
                    Send(new{type="decomposeResult",id=decId,ok=false,items=Array.Empty<TaskBatchDraft>(),error=dcfg.Engine=="cloud"?"请先在「陪伴设置」配置云端 API Key 与模型":"请先在本机启动 Ollama 并拉取模型，或切至云端引擎"});
                    break;
                }
                decomposing?.Cancel();
                using(var run=new CancellationTokenSource()){
                    decomposing=run;
                    try{
                        var goals=tasks.LoadAll().Where(x=>x.Level=="goal"||x.Level=="milestone").Select(x=>(x.Id,x.Title)).ToList();
                        var todayIso=DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
                        var items=await VisionEngine.DecomposeTasks(dcfg,secrets,rawText,goals,todayIso,run.Token,diag);
                        if(decomposing==run){
                            decomposing=null;
                            if(!run.IsCancellationRequested)Send(new{type="decomposeResult",id=decId,ok=true,items,error=""});
                        }
                    }catch(Exception ex){
                        var err=VisionEngine.FriendlyException(ex,dcfg.Engine=="cloud",dcfg.DirectDomestic);
                        if(decomposing==run){
                            decomposing=null;
                            if(!run.IsCancellationRequested)Send(new{type="decomposeResult",id=decId,ok=false,items=Array.Empty<TaskBatchDraft>(),error=err});
                        }
                    }
                }
                break;
            case "models":await LoadModels();break;
            case "autoStart":
                bool want=d.GetProperty("enable").GetBoolean();
                bool okAuto=verify?true:SetAutoStart(want);
                Send(new{type="autoStart",enable=verify?want:GetAutoStart(),ok=okAuto});
                break;
            case "diag":case "diagPrefs":case "diagRule":case "diagState":case "clearDiag":case "exportDiag":case "exportDiagFull":
                await Diagnostics(S("type"),d);break;
            case "escalate":
                if(!verify){
                    bool card=d.TryGetProperty("card",out var c1)&&c1.GetBoolean();
                    bool sound=d.TryGetProperty("sound",out var s1)&&s1.GetBoolean();
                    string msg=d.TryGetProperty("message",out var m1)?(m1.GetString()??""):"";
                    if(card&&msg!="")tray.ShowBalloonTip(5000,"Vigil 温和提醒",msg,Forms.ToolTipIcon.None);
                    if(sound)System.Media.SystemSounds.Asterisk.Play();
                }
                break;
            case "saveKey":
                try {
                    secrets.Set(S("provider"),S("apiKey"));
                    diag.Event(Area.配置,Topic.更新凭证);
                    Send(new{type="keys",keys=secrets.Summaries(VisionEngine.ProviderIds),ok=true});
                } catch(Exception ex){
                    diag.Event(Area.配置,Topic.更新凭证,ex);
                    Send(new{type="keys",keys=secrets.Summaries(VisionEngine.ProviderIds),ok=false,error=ex.Message});
                }
                break;
            case "testConnection":
                if(verify){Send(new{type="testResult",ok=true,ms=142,message="云端直连测试通过（验证模式）"});break;}
                testing?.Cancel();
                using(var run=new CancellationTokenSource()){
                    testing=run;
                    var outcome=await VisionEngine.TestConnection(ParseEngine(d),secrets,run.Token,diag);
                    if(testing==run){
                        testing=null;
                        if(!run.IsCancellationRequested)Send(new{type="testResult",ok=outcome.Ok,ms=outcome.Ms,message=outcome.Message});
                    }
                }
                break;
            case "save":
                try {if(!verify){File.WriteAllText(db+".tmp",d.GetProperty("data").GetRawText()); File.Move(db+".tmp",db,true);diag.Event(Area.存储,Topic.保存账本,session:diagSession);}}
                catch(Exception ex) when(ex is IOException or UnauthorizedAccessException){
                    diag.Event(Area.存储,Topic.保存账本,ex,diagSession);Send(new{type="disk"});
                }
                break;
            case "island":
                active=d.GetProperty("active").GetBoolean();
                if(!active){island.Hide();StopVision();}
                else if(d.GetProperty("show").GetBoolean())island.RenderState(d);else island.Hide();
                break;
            case "permit":
                StopVision();if(!locked&&!verify)permit=S("id");break;
            case "cancel":StopVision();break;
            case "stopReview":reflection?.Cancel();break;
            case "review":
                var reviewId=S("id");
                var rcfg=ParseEngine(d);
                bool canReview=rcfg.Engine=="cloud"
                    ?(secrets.Has(rcfg.Provider)&&!string.IsNullOrWhiteSpace(rcfg.CloudModel))
                    :models.Contains(rcfg.LocalModel);
                if(verify||!canReview||locked){Send(new{type="review",id=reviewId,text=""});return;}
                reflection?.Cancel();
                using(var run=new CancellationTokenSource()){
                    reflection=run;
                    string text="",error="";
                    try{text=await VisionEngine.Reflect(rcfg,secrets,S("facts"),run.Token,diag);}
                    catch(Exception ex){error=VisionEngine.FriendlyException(ex,rcfg.Engine=="cloud",rcfg.DirectDomestic);}
                    if(reflection==run){
                        reflection=null;
                        if(!run.IsCancellationRequested)Send(new{type="review",id=reviewId,text,error});
                    }
                }
                break;
            case "judge":await Judge(d);break;
            case "partnerCreateInvite":
                try{
                    var relayUrl=OptS(d,"relayUrl");
                    var hostNick=OptS(d,"hostNickname","我");
                    var guestNick=OptS(d,"guestNickname","TA");
                    var pass=OptS(d,"passphrase");
                    bool incCloud=OptB(d,"includeCloud",false);
                    var cProvider=OptS(d,"cloudProvider","siliconflow");
                    var cModel=OptS(d,"cloudModel");
                    var cCustomUrl=OptS(d,"cloudCustomUrl");
                    bool cDirect=OptB(d,"cloudDirectDomestic",true);

                    var roomId=OptS(d,"roomId");
                    var roomSecret=secrets.Get("partner_room_secret");
                    if(string.IsNullOrWhiteSpace(roomId)||string.IsNullOrWhiteSpace(roomSecret)){
                        roomId=PartnerSync.NewRoomId();
                        roomSecret=PartnerSync.NewRoomSecret();
                        secrets.Set("partner_room_secret",roomSecret);
                    }

                    var cloudKey="";
                    if(incCloud){
                        cloudKey=secrets.Get(cProvider);
                        if(string.IsNullOrWhiteSpace(cloudKey))
                            throw new InvalidOperationException("当前所选云端服务尚未保存 API Key，请先配置或取消勾选同步云端 AI");
                    }

                    var payload=new InvitePayload(1,relayUrl,roomId,roomSecret,hostNick,guestNick,incCloud,cProvider,cModel,cCustomUrl,cDirect,cloudKey);
                    var code=PartnerSync.CreateInvite(payload,pass);
                    Send(new{type="partnerInviteCreated",ok=true,code,roomId,error=""});
                }catch(Exception ex){
                    Send(new{type="partnerInviteCreated",ok=false,code="",roomId="",error=ex.Message});
                }
                break;
            case "partnerPreviewInvite":
                try{
                    var inv=PartnerSync.DecryptInvite(OptS(d,"code"),OptS(d,"passphrase"));
                    Send(new{
                        type="partnerInvitePreview",
                        ok=true,
                        preview=new{
                            relayUrl=inv.RelayUrl,
                            roomId=inv.RoomId,
                            hostNickname=inv.HostNickname,
                            guestNickname=inv.GuestNickname,
                            includeCloud=inv.IncludeCloud&&!string.IsNullOrWhiteSpace(inv.CloudApiKey),
                            cloudProvider=inv.CloudProvider,
                            cloudModel=inv.CloudModel
                        },
                        error=""
                    });
                }catch(Exception ex){
                    Send(new{type="partnerInvitePreview",ok=false,preview=(object?)null,error=ex.Message});
                }
                break;
            case "partnerAcceptInvite":
                try{
                    var inv=PartnerSync.DecryptInvite(OptS(d,"code"),OptS(d,"passphrase"));
                    secrets.Set("partner_room_secret",inv.RoomSecret);
                    object? cloudPatch=null;
                    if(inv.IncludeCloud&&!string.IsNullOrWhiteSpace(inv.CloudProvider)&&!string.IsNullOrWhiteSpace(inv.CloudApiKey)){
                        secrets.Set(inv.CloudProvider,inv.CloudApiKey);
                        cloudPatch=new{
                            engine="cloud",
                            provider=inv.CloudProvider,
                            cloudModel=inv.CloudModel,
                            customUrl=inv.CloudCustomUrl,
                            directDomestic=inv.CloudDirectDomestic
                        };
                    }
                    var myNick=OptS(d,"myNickname");
                    if(string.IsNullOrWhiteSpace(myNick))myNick=string.IsNullOrWhiteSpace(inv.GuestNickname)?"我":inv.GuestNickname;
                    var partnerNick=string.IsNullOrWhiteSpace(inv.HostNickname)?"TA":inv.HostNickname;
                    bool useSysProxy=OptB(d,"useSystemProxy",true);

                    Send(new{
                        type="partnerPaired",
                        ok=true,
                        partner=new{
                            enabled=true,
                            role="guest",
                            roomId=inv.RoomId,
                            relayUrl=inv.RelayUrl,
                            myNickname=myNick,
                            partnerNickname=partnerNick,
                            useSystemProxy=useSysProxy
                        },
                        keys=secrets.Summaries(VisionEngine.ProviderIds),
                        cloudPatch,
                        error=""
                    });
                }catch(Exception ex){
                    Send(new{type="partnerPaired",ok=false,partner=(object?)null,keys=secrets.Summaries(VisionEngine.ProviderIds),cloudPatch=(object?)null,error=ex.Message});
                }
                break;
            case "partnerUnpair":
                secrets.Set("partner_room_secret","");
                Send(new{type="partnerUnpaired",ok=true});
                break;
            case "partnerTestRelay":
                if(verify){
                    Send(new{type="partnerRelayTest",ok=true,ms=84,message="伴侣中继连接正常（验证模式）"});
                    break;
                }
                partnerTesting?.Cancel();
                using(var run=new CancellationTokenSource()){
                    partnerTesting=run;
                    var (ok,ms,message)=await PartnerSync.TestRelayAsync(OptS(d,"relayUrl"),OptB(d,"useSystemProxy",true),run.Token);
                    if(partnerTesting==run){
                        partnerTesting=null;
                        if(!run.IsCancellationRequested)Send(new{type="partnerRelayTest",ok,ms,message});
                    }
                }
                break;
            case "partnerSync":{
                var syncDate=OptS(d,"date",DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));
                var syncRoom=OptS(d,"roomId","r_demo00000001");
                if(verify){
                    var nowMs=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    var demoSnap=new{
                        ok=true,
                        roomId=syncRoom,
                        date=syncDate,
                        serverTime=nowMs,
                        presence=new{
                            host=new{memberId="host",nickname="我",active=false,paused=false,stateText="今日已完成 2 段",todayCount=2,todayMinutes=75,updatedAt=nowMs},
                            guest=new{memberId="guest",nickname="TA",active=true,paused=false,stateText="正在专注 · 整理论文实验图表",todayCount=2,todayMinutes=80,updatedAt=nowMs}
                        },
                        days=new Dictionary<string,object>{
                            [syncDate]=new{
                                host=new{
                                    memberId="host",nickname="我",date=syncDate,segmentsCount=2,totalMinutes=75,offlineMinutes=25,restDay=false,
                                    aiDigest="• 完成访谈编码整理与文献批注\n• 产出 1 页方法小节骨架\n• 明天继续补全实验结果表",
                                    sessions=new object[]{
                                        new{id="v_h1",task="精读眼动实验文献",start=nowMs-7200000,end=nowMs-4200000,minutes=50,planMinutes=45,criteria="梳理 3 个核心指标",result="已完成",activitySummary="阅读PDF与记录批注",note="已整理出注视时长口径",offline=false},
                                        new{id="v_h2",task="图书馆纸质书精读",start=nowMs-3600000,end=nowMs-2100000,minutes=25,planMinutes=25,criteria="读完第三章",result="已完成",activitySummary="离线学习补记",note="重点摘录了实验范式",offline=true}
                                    },
                                    updatedAt=nowMs
                                },
                                guest=new{
                                    memberId="guest",nickname="TA",date=syncDate,segmentsCount=2,totalMinutes=80,offlineMinutes=0,restDay=false,
                                    aiDigest="• 推进实证数据清洗并验证样本完整性\n• 完成 2 张核心分布图初版\n• 明天继续完善图注与回归稳健性检验",
                                    sessions=new object[]{
                                        new{id="v_g1",task="清洗实证样本数据",start=nowMs-9000000,end=nowMs-6300000,minutes=45,planMinutes=45,criteria="确认无缺失异常值",result="已完成",activitySummary="编写清洗脚本与核对表格",note="全部样本校验通过",offline=false},
                                        new{id="v_g2",task="绘制实验结果主图",start=nowMs-5400000,end=nowMs-3300000,minutes=35,planMinutes=35,criteria="输出两张高清图",result="有进展",activitySummary="调整图表配色与坐标轴",note="初版已出，明天润色图注",offline=false}
                                    },
                                    updatedAt=nowMs
                                }
                            }
                        },
                        reactions=new{
                            guest=new{fromMember="guest",date=syncDate,sticker="很棒",note="今天节奏很稳，明天一起加油",updatedAt=nowMs-600000}
                        }
                    };
                    Send(new{type="partnerSnapshot",ok=true,snapshot=demoSnap,error=""});
                    break;
                }
                var roomSecret=secrets.Get("partner_room_secret");
                if(string.IsNullOrWhiteSpace(roomSecret)){
                    Send(new{type="partnerSnapshot",ok=false,snapshot=(object?)null,error="未找到伴侣房间凭证，请重新配对"});
                    break;
                }
                var weekList=new List<string>();
                if(d.TryGetProperty("weekDates",out var wdEl)&&wdEl.ValueKind==JsonValueKind.Array){
                    foreach(var item in wdEl.EnumerateArray())
                        if(item.ValueKind==JsonValueKind.String&&!string.IsNullOrWhiteSpace(item.GetString()))
                            weekList.Add(item.GetString()!.Trim());
                }
                JsonElement? presEl=d.TryGetProperty("presence",out var pe)&&pe.ValueKind==JsonValueKind.Object?pe.Clone():null;
                JsonElement? dayEl=d.TryGetProperty("dayPayload",out var de)&&de.ValueKind==JsonValueKind.Object?de.Clone():null;

                partnerSyncing?.Cancel();
                using(var run=new CancellationTokenSource()){
                    partnerSyncing=run;
                    var (ok,snapJson,err)=await PartnerSync.SyncAsync(
                        OptS(d,"relayUrl"),syncRoom,roomSecret,OptS(d,"memberId"),
                        OptB(d,"useSystemProxy",true),syncDate,weekList.ToArray(),presEl,dayEl,run.Token);
                    if(partnerSyncing==run){
                        partnerSyncing=null;
                        if(!run.IsCancellationRequested){
                            if(ok){
                                using var snapDoc=JsonDocument.Parse(snapJson);
                                Send(new{type="partnerSnapshot",ok=true,snapshot=snapDoc.RootElement,error=""});
                            }else{
                                Send(new{type="partnerSnapshot",ok=false,snapshot=(object?)null,error=err});
                            }
                        }
                    }
                }
                break;
            }
            case "partnerReact":{
                var fromMember=OptS(d,"fromMember");
                var reactDate=OptS(d,"date",DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));
                var sticker=OptS(d,"sticker");
                var note=OptS(d,"note");
                if(verify){
                    var demoReact=new PartnerReaction(fromMember,reactDate,sticker,note,DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
                    Send(new{type="partnerReacted",ok=true,reaction=demoReact,error=""});
                    break;
                }
                var roomSecret=secrets.Get("partner_room_secret");
                if(string.IsNullOrWhiteSpace(roomSecret)){
                    Send(new{type="partnerReacted",ok=false,reaction=(object?)null,error="未找到伴侣房间凭证，请重新配对"});
                    break;
                }
                var (ok,reaction,err)=await PartnerSync.SendReactionAsync(
                    OptS(d,"relayUrl"),OptS(d,"roomId"),roomSecret,OptB(d,"useSystemProxy",true),
                    fromMember,reactDate,sticker,note,CancellationToken.None);
                Send(new{type="partnerReacted",ok,reaction,error=err});
                break;
            }
            case "summarizeDay":{
                var sumId=S("id");
                if(verify){
                    Send(new{
                        type="daySummary",
                        id=sumId,
                        ok=true,
                        text="• 完成眼动文献精读与访谈编码整理，核心口径已明确\n• 产出方法小节草稿并补齐关键参考批注\n• 明天继续核对数据清洗脚本并完善结果图表",
                        error=""
                    });
                    break;
                }
                var scfg=ParseEngine(d);
                bool canSum=scfg.Engine=="cloud"
                    ?(secrets.Has(scfg.Provider)&&!string.IsNullOrWhiteSpace(scfg.CloudModel))
                    :models.Contains(scfg.LocalModel);
                if(!canSum){
                    Send(new{type="daySummary",id=sumId,ok=false,text="",error=scfg.Engine=="cloud"?"请先在「陪伴设置」配置云端 API Key 与模型":"请先启动本机 Ollama 模型，或切换至云端引擎"});
                    break;
                }
                summarizing?.Cancel();
                using(var run=new CancellationTokenSource()){
                    summarizing=run;
                    try{
                        var text=await VisionEngine.SummarizeDayProgress(scfg,secrets,OptS(d,"facts"),run.Token,diag);
                        if(summarizing==run){
                            summarizing=null;
                            if(!run.IsCancellationRequested)Send(new{type="daySummary",id=sumId,ok=true,text,error=""});
                        }
                    }catch(Exception ex){
                        var err=VisionEngine.FriendlyException(ex,scfg.Engine=="cloud",scfg.DirectDomestic);
                        if(summarizing==run){
                            summarizing=null;
                            if(!run.IsCancellationRequested)Send(new{type="daySummary",id=sumId,ok=false,text="",error=err});
                        }
                    }
                }
                break;
            }
        }
    }
    async Task LoadModels(){
        if(verify)return;
        try{
            models=await LocalVision.Models();
            diag.Add(models.Length>0?new(Area.模型,Topic.本机模型列表):new(Area.模型,Topic.未发现视觉模型,Severity.注意));
        }catch(Exception ex){
            models=Array.Empty<string>();
            diag.Event(Area.模型,Topic.本机模型列表,ex);
        }
        Send(new{type="models",models});
    }
    async Task Verify(){
        try{
            File.WriteAllText(Path.Combine(folder,"checks.txt"),"");
            if(File.Exists(Path.Combine(folder,"error.txt")))File.Delete(Path.Combine(folder,"error.txt"));
            await Task.Delay(950);
            var scenarios=new[]{
                "runtime_idle","home","tasks","tasks_wide","tasks_decompose","live","live_compact","live_max","done",
                "log","review","settings","settings_cloud","onboarding","manual","partner","compact",
                "timeline_day","timeline_zoom","timeline_record","enlarged","maximized","restored","zoom150","empty","presets","preset_live",
                "runtime_compact","runtime_ai","runtime_minimal","runtime_status","runtime_fault","runtime_clear",
                "focus_before","focus_after","focus_settings","focus_sun","focus_boat","focus_hike","focus_sky",
                "focus_ring","focus_steps","focus_plain","focus_plant","focus_paused","focus_overtime","focus_extended","focus_hidden","focus_free"
            };
            foreach(var name in scenarios){
                switch(name){
                    case "focus_sun": Width=1330;Height=840;break;
                    case "focus_hike": WindowState=WindowState.Maximized;break;
                    case "focus_sky": WindowState=WindowState.Normal;break;
                    case "live_compact": case "compact": Width=890;Height=620;break;
                    case "runtime_ai": case "tasks_wide": case "live_max": case "maximized": WindowState=WindowState.Maximized;break;
                    case "runtime_minimal": case "runtime_fault": case "tasks_decompose": WindowState=WindowState.Normal;break;
                    case "done": WindowState=WindowState.Normal;Width=1140;Height=790;break;
                    case "enlarged": Width=1480;Height=900;break;
                    case "restored": WindowState=WindowState.Normal;break;
                    case "zoom150": web.ZoomFactor=1.5;break;
                    case "empty": web.ZoomFactor=1;Width=890;Height=620;break;
                }
                var setup=await web.ExecuteScriptAsync($"window.check('{name}')");
                if(!setup.StartsWith("["))throw new InvalidOperationException($"场景执行失败 {name}");
                await Task.Delay(name=="focus_after"?780:520);
                if((name is "runtime_ai" or "tasks_wide" or "live_max" or "maximized") && WindowState!=WindowState.Maximized)
                    throw new InvalidOperationException("未最大化");
                if(name=="restored" && (WindowState!=WindowState.Normal || Math.Abs(ActualWidth-1480)>2 || Math.Abs(ActualHeight-900)>2))
                    throw new InvalidOperationException("窗口未还原");
                var result=await web.ExecuteScriptAsync($"window.checkLayout('{name}')");
                File.AppendAllText(Path.Combine(folder,"checks.txt"),name+" "+result+"\n");
                if(name=="live")island.Preview(Path.Combine(folder,"island.png"));
                if(name is "focus_before" or "focus_after" or "focus_paused" or "focus_overtime" or "focus_plain" or "focus_hidden" or "focus_free"){
                    island.Preview(Path.Combine(folder,name+"_collapsed.png"),false);
                    island.Preview(Path.Combine(folder,name+"_expanded.png"));
                }
                using var f=File.Create(Path.Combine(folder,name+".png"));
                await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            Close();
        }catch(Exception e){Fail(e);}
    }
}
