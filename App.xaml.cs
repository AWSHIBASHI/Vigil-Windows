using System;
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
        static void Assert(bool cond,string msg){if(!cond)throw new Exception("SelfTest failed: "+msg);}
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

            var dlog=new DiagLog(tmpDir,persist:true);
            dlog.Record("cloud:siliconflow","Qwen/Qwen3.5-9B",701,"related");
            Assert(dlog.Recent(5).Length==1&&dlog.Recent(5)[0].Contains("701ms"),"DiagLog record and read");

            File.WriteAllText("self-test.txt","PASS 15/15");
        } finally {
            try{Directory.Delete(tmpDir,true);}catch{}
        }
    }
}
class Shell:Window {
    const string RunKeyPath=@"Software\Microsoft\Windows\CurrentVersion\Run";
    const string RunValueName="VigilCompanionDev";
    readonly bool verify;
    readonly string folder,db;
    readonly SecretStore secrets;
    readonly DiagLog diag;
    readonly ScreenGuard guard=new();
    readonly WebView2 web=new();
    readonly Island island;
    readonly Forms.NotifyIcon tray;
    readonly DispatcherTimer pulse=new(){Interval=TimeSpan.FromMilliseconds(500)};
    readonly EventWaitHandle? reveal;
    bool ready,active,locked,quitting;
    string[] models=Array.Empty<string>();
    CancellationTokenSource? request,reflection,testing;
    string? permit;
    DateTime lastTick=DateTime.UtcNow;
    static Stream Resource(string name)=>Assembly.GetExecutingAssembly().GetManifestResourceStream("Vigil."+name)!;
    static string Asset(string name){using var s=new StreamReader(Resource("ui."+name));return s.ReadToEnd();}
    public Shell(bool check,bool startTray=false){
        verify=check;
        folder=verify?Path.GetFullPath("artifacts"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VigilCompanionDev");
        Directory.CreateDirectory(folder);db=Path.Combine(folder,"sessions.json");
        secrets=new SecretStore(folder,persist:!verify);
        diag=new DiagLog(folder,persist:!verify);
        Title="Vigil Dev  ·  开发版";Width=Math.Min(1140,SystemParameters.WorkArea.Width);Height=Math.Min(790,SystemParameters.WorkArea.Height);
        MinWidth=880;MinHeight=612;WindowStartupLocation=WindowStartupLocation.CenterScreen;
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
            ready=false;StopVision();reflection?.Cancel();testing?.Cancel();pulse.Stop();SystemEvents.SessionSwitch-=Session;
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
        var html=Asset("index.html").Replace("/*STYLE*/",Asset("style.css")).Replace("/*CORE*/",Asset("core.js")).Replace("/*APP*/",Asset("app.js"));
        c.NavigateToString(html);
    }
    async Task Handle(string json){
        using var doc=JsonDocument.Parse(json);
        var d=doc.RootElement;
        string S(string k)=>d.GetProperty(k).GetString()!;
        switch(S("type")){
            case "init":
                ready=true;
                var state=File.Exists(db)&&!verify?File.ReadAllText(db):"";
                if(state!=""){using var chk=JsonDocument.Parse(state);if(!chk.RootElement.TryGetProperty("rows",out _))throw new InvalidDataException("记录格式错误");}
                Send(new{type="init",state,verify,presets=PresetsPayload(),keys=secrets.Summaries(VisionEngine.ProviderIds),autoStart=verify?false:GetAutoStart()});
                pulse.Start();
                if(verify)_=Verify();
                else await LoadModels();
                break;
            case "models":await LoadModels();break;
            case "autoStart":
                bool want=d.GetProperty("enable").GetBoolean();
                bool okAuto=verify?true:SetAutoStart(want);
                Send(new{type="autoStart",enable=verify?want:GetAutoStart(),ok=okAuto});
                break;
            case "diag":
                Send(new{type="diag",lines=diag.Recent(80)});
                break;
            case "clearDiag":
                diag.Clear();
                Send(new{type="diag",lines=Array.Empty<string>()});
                break;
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
                    Send(new{type="keys",keys=secrets.Summaries(VisionEngine.ProviderIds),ok=true});
                } catch(Exception ex){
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
                try {if(!verify){File.WriteAllText(db+".tmp",d.GetProperty("data").GetRawText()); File.Move(db+".tmp",db,true);}}
                catch(IOException){Send(new{type="disk"});}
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
            case "judge":
                string id=S("id");
                var jcfg=ParseEngine(d);
                bool readyEngine=jcfg.Engine=="cloud"
                    ?(secrets.Has(jcfg.Provider)&&!string.IsNullOrWhiteSpace(jcfg.CloudModel))
                    :models.Contains(jcfg.LocalModel);
                if(verify||id!=permit||request!=null||!active||locked||IsActive||LocalVision.Self()||LocalVision.Idle()>=90||!readyEngine){
                    Send(new{type="vision",id,level="skip",detail="",activity=""});return;
                }
                using(var run=new CancellationTokenSource()){
                    request=run;
                    var startedAt=DateTime.UtcNow;
                    JudgeOutcome outcome;
                    try {outcome=await guard.Evaluate(jcfg,secrets,S("task"),run.Token,diag);}
                    catch(Exception ex){
                        var errText=VisionEngine.FriendlyException(ex,jcfg.Engine=="cloud",jcfg.DirectDomestic);
                        diag.Record(jcfg.Engine=="cloud"?"cloud:"+jcfg.Provider:"local",
                            jcfg.Engine=="cloud"?jcfg.CloudModel:jcfg.LocalModel,
                            (long)(DateTime.UtcNow-startedAt).TotalMilliseconds,"err",errText);
                        // 前台灵动岛报错克制化：不暴露长段技术英文，详细错误留在诊断日志
                        var quietMsg=jcfg.Engine=="cloud"?"云端暂不可用 · 继续计时":"本机分析中断 · 继续计时";
                        outcome=new JudgeOutcome("error",quietMsg);
                    }
                    if(request==run){
                        request=null;
                        if(permit==id&&(DateTime.UtcNow-startedAt).TotalSeconds<=25){
                            Send(new{type="vision",id,level=outcome.Level,detail=outcome.Detail,activity=outcome.Activity,cached=outcome.Cached,fromRule=outcome.FromRule});
                        }
                    }
                }
                break;
        }
    }
    async Task LoadModels(){
        try{models=await LocalVision.Models();}catch{models=Array.Empty<string>();}
        Send(new{type="models",models});
    }
    async Task Verify(){
        try{
            File.WriteAllText(Path.Combine(folder,"checks.txt"),"");
            if(File.Exists(Path.Combine(folder,"error.txt")))File.Delete(Path.Combine(folder,"error.txt"));
            await Task.Delay(950);
            foreach(var name in new[]{"home","live","done","log","review","settings","settings_cloud","compact"}){
                if(name=="compact"){Width=890;Height=620;}
                var result=await web.ExecuteScriptAsync($"window.check('{name}')");
                File.AppendAllText(Path.Combine(folder,"checks.txt"),name+" "+result+"\n");
                await Task.Delay(480);
                if(name=="live")island.Preview(Path.Combine(folder,"island.png"));
                using var f=File.Create(Path.Combine(folder,name+".png"));
                await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            Close();
        }catch(Exception e){Fail(e);}
    }
}
