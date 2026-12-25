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

            var dlog=new DiagLog(tmpDir,persist:true);
            dlog.Record("cloud:siliconflow","Qwen/Qwen3.5-9B",701,"related");
            Assert(dlog.Recent(5).Length==1&&dlog.Recent(5)[0].Contains("701ms"),"DiagLog record and read");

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

            File.WriteAllText("self-test.txt",$"PASS {passed}/{passed}");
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
    readonly TaskStore tasks;
    readonly ScreenGuard guard=new();
    readonly WebView2 web=new();
    readonly Island island;
    readonly Forms.NotifyIcon tray;
    readonly DispatcherTimer pulse=new(){Interval=TimeSpan.FromMilliseconds(500)};
    readonly EventWaitHandle? reveal;
    bool ready,active,locked,quitting;
    string[] models=Array.Empty<string>();
    CancellationTokenSource? request,reflection,testing,decomposing;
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
        tasks=new TaskStore(Path.Combine(folder,"Tasks"));
        if(verify)tasks.SeedVerifySamples();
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
            ready=false;StopVision();reflection?.Cancel();testing?.Cancel();decomposing?.Cancel();pulse.Stop();SystemEvents.SessionSwitch-=Session;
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
        static string OptS(JsonElement el,string k,string fb="")=>el.TryGetProperty(k,out var v)&&v.ValueKind==JsonValueKind.String?(v.GetString()??fb):fb;
        static int OptI(JsonElement el,string k,int fb=0){
            if(!el.TryGetProperty(k,out var v))return fb;
            if(v.ValueKind==JsonValueKind.Number&&v.TryGetInt32(out var n))return n;
            if(v.ValueKind==JsonValueKind.String&&int.TryParse(v.GetString(),out var n2))return n2;
            return fb;
        }
        void SendTasks(string? savedId=null,int? batchCount=null){
            Send(new{type="tasks",dir=tasks.DirectoryPath,isDefault=tasks.IsDefaultDirectory,tasks=tasks.LoadAll(),savedId,batchCount});
        }
        switch(S("type")){
            case "init":
                ready=true;
                var state=File.Exists(db)&&!verify?File.ReadAllText(db):"";
                if(state!=""){
                    using var chk=JsonDocument.Parse(state);
                    if(!chk.RootElement.TryGetProperty("rows",out _))throw new InvalidDataException("记录格式错误");
                    if(!verify&&chk.RootElement.TryGetProperty("prefs",out var pr)&&pr.ValueKind==JsonValueKind.Object&&pr.TryGetProperty("taskDir",out var td)&&td.ValueKind==JsonValueKind.String){
                        var customDir=td.GetString()??"";
                        if(!string.IsNullOrWhiteSpace(customDir)&&Directory.Exists(customDir)){
                            try{tasks.SetDirectory(customDir);}catch{}
                        }
                    }
                }
                Send(new{type="init",state,verify,presets=PresetsPayload(),keys=secrets.Summaries(VisionEngine.ProviderIds),autoStart=verify?false:GetAutoStart(),tasks=tasks.LoadAll(),taskDir=tasks.DirectoryPath,taskDirDefault=tasks.IsDefaultDirectory});
                pulse.Start();
                if(verify)_=Verify();
                else await LoadModels();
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
                    Send(new{type="taskError",message="保存任务 Markdown 失败："+ex.Message});
                }
                break;
            case "setTaskStatus":
                try{
                    tasks.SetStatus(S("id"),S("status"));
                    SendTasks();
                }catch(Exception ex){
                    Send(new{type="taskError",message="更新任务状态失败："+ex.Message});
                }
                break;
            case "deleteTask":
                try{
                    tasks.DeleteTask(S("id"));
                    SendTasks();
                }catch(Exception ex){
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
                    Send(new{type="taskLogged",updated,taskId=req.TaskId,minutes=mins,tasks=tasks.LoadAll()});
                }catch(Exception ex){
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
            foreach(var name in new[]{"home","tasks","tasks_decompose","live","done","log","review","settings","settings_cloud","compact"}){
                if(name=="compact"){Width=890;Height=620;}
                var result=await web.ExecuteScriptAsync($"window.check('{name}')");
                File.AppendAllText(Path.Combine(folder,"checks.txt"),name+" "+result+"\n");
                await Task.Delay(520);
                if(name=="live")island.Preview(Path.Combine(folder,"island.png"));
                using var f=File.Create(Path.Combine(folder,name+".png"));
                await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            Close();
        }catch(Exception e){Fail(e);}
    }
}
