using System;
using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace Vigil;

partial class Shell {
    long diagSession;
    int diagRound;
    bool diagPaused;
    string diagObservation="";
    int clearGeneration;

    void TrackSession(long start,bool paused,string observation){
        if(start!=diagSession){
            if(diagSession!=0)diag.Event(Area.计时,Topic.结束计时,session:diagSession);
            diagSession=start;
            diagObservation="";
            diagPaused=false;
            if(start==0)return;
            diagRound=diag.LastRound(start);
            diag.Event(Area.计时,Topic.开始计时,session:start);
        }
        if(start==0)return;
        if(paused!=diagPaused){
            diagPaused=paused;
            diag.Event(Area.计时,paused?Topic.暂停计时:Topic.继续计时,session:start);
        }
        if(observation==diagObservation)return;
        diagObservation=observation;
        var topic=observation switch {
            "on"=>Topic.已开启观察,"paused"=>Topic.暂停观察,"idle"=>Topic.无输入暂缓观察,
            "self"=>Topic.等待工作窗口,_=>Topic.未启用观察
        };
        diag.Event(Area.观察,topic,session:start);
    }

    async Task Diagnostics(string type,JsonElement d){
        try{
            switch(type){
                case "diagState":
                    TrackSession(d.GetProperty("start").GetInt64(),d.GetProperty("paused").GetBoolean(),
                        d.GetProperty("observation").GetString()??"");
                    return;
                case "diagRule":
                    if(Enum.TryParse<Handling>(d.GetProperty("rule").GetString(),out var rule)&&Enum.IsDefined(rule))
                        diag.Resolve(d.GetProperty("session").GetInt64(),d.GetProperty("round").GetInt32(),rule);
                    return;
                case "clearDiag":
                    clearGeneration++;
                    await diag.Clear();
                    Send(new{type="diagNotice",message=diag.Failed?"清理未完成，请检查本机目录权限":"已清理本机运行记录"});
                    break;
                case "exportDiag":
                    if(verify||locked)return;
                    var save=new SaveFileDialog {Title="导出全部脱敏运行记录",Filter="JSON 文件|*.json",
                        FileName=$"Vigil-runtime-{DateTime.Now:yyyyMMdd-HHmmss}.json",AddExtension=true};
                    if(save.ShowDialog(this)!=true)return;
                    if(!save.FileName.EndsWith(".json",StringComparison.OrdinalIgnoreCase)||File.Exists(save.FileName)){
                        Send(new{type="diagNotice",message="请使用新的 .json 文件名"});return;
                    }
                    await Task.Run(()=>diag.Export(save.FileName));
                    Send(new{type="diagNotice",message="已导出全部脱敏运行记录"});
                    return;
            }
            var revision=diag.Revision;
            if(d.TryGetProperty("revision",out var rev)&&rev.TryGetInt32(out int current)&&current==revision)return;
            var rows=diag.Snapshot();
            var json=await Task.Run(()=>JsonSerializer.Serialize(new{type="diag",revision,rows,failed=diag.Failed},
                new JsonSerializerOptions { Converters={new System.Text.Json.Serialization.JsonStringEnumConverter()} }));
            if(ready&&revision==diag.Revision)web.CoreWebView2.PostWebMessageAsJson(json);
        }catch{
            if(ready)Send(new{type="diagNotice",message="诊断操作失败，请检查目录权限及可用空间"});
        }
    }

    async Task Judge(JsonElement d){
        var id=d.GetProperty("id").GetString()!;
        var cfg=ParseEngine(d);
        bool readyEngine=cfg.Engine=="cloud"
            ?secrets.Has(cfg.Provider)&&!string.IsNullOrWhiteSpace(cfg.CloudModel)
            :Array.IndexOf(models,cfg.LocalModel)>=0;
        var session=diagSession;
        var round=++diagRound;
        var generation=clearGeneration;
        var timer=Stopwatch.StartNew();
        var trace=new VisionAttempt();
        void Record(JudgeOutcome outcome,Exception? error=null,bool cancelled=false){
            var result=cancelled?Verdict.已取消:outcome.Level switch {
                "related"=>Verdict.相关,"away"=>Verdict.偏离,"unknown"=>Verdict.不确定,
                "skip"=>Verdict.跳过,_=>Verdict.失败
            };
            var severity=cancelled?Severity.注意:error!=null?Severity.错误:Severity.信息;
            var retry=cancelled?Retry.无:trace.Result(error);
            if(generation==clearGeneration)diag.Add(new(Area.观察,Topic.判断,severity,error==null?Fault.无:DiagLog.Classify(error),
                session,round,DiagLog.Model(cfg),timer.ElapsedMilliseconds,result,outcome.Summary,
                outcome.Reason,outcome.Rule,retry));
            if(!cancelled)Send(new{type="vision",id,session,round,level=outcome.Level,detail=outcome.Detail,
                activity=outcome.Activity,cached=outcome.Cached,fromRule=outcome.FromRule});
        }
        // WebView integration fixture. No foreground lookup, capture or network in verification.
        if(verify && d.TryGetProperty("fixture",out var sample)){
            switch(sample.GetInt32()){
                case 1:Record(new("skip","",Rule:Handling.窗口刚切换));break;
                case 2:Record(new("error","",Rule:Handling.分析失败继续计时),new TimeoutException());break;
                case 3:Record(new("related","",Summary:Scene.阅读,Reason:Basis.查找相关资料));break;
                default:Record(new("away","",Summary:Scene.影音,Reason:Basis.主题明显无关));break;
            }
            return;
        }
        var skip=verify||id!=permit||!active||locked?Handling.当前无观察授权:
            request!=null?Handling.已有请求:IsActive||LocalVision.Self()?Handling.等待工作窗口:
            LocalVision.Idle()>=90?Handling.空闲暂停:!readyEngine?Handling.模型未就绪:Handling.未收到规则结果;
        if(skip!=Handling.未收到规则结果){Record(new("skip","",Rule:skip));return;}

        using var run=new CancellationTokenSource();
        request=run;
        run.CancelAfter(TimeSpan.FromSeconds(25));
        JudgeOutcome outcome;
        Exception? failure=null;
        try{
            outcome=await guard.Evaluate(cfg,secrets,d.GetProperty("task").GetString()!,run.Token,trace);
        }catch(Exception ex){
            failure=ex;
            outcome=new("error",cfg.Engine=="cloud"?"云端暂不可用 · 继续计时":"本机分析中断 · 继续计时",Rule:Handling.分析失败继续计时);
        }
        bool cancelled=request!=run||permit!=id;
        if(request==run)request=null;
        if(cancelled)outcome=new("skip","",Rule:Handling.会话状态改变);
        else if(timer.Elapsed.TotalSeconds>25){
            failure=new TimeoutException();
            outcome=new("error","分析超时 · 继续计时",Rule:Handling.超时丢弃);
        }
        Record(outcome,cancelled?null:failure,cancelled);
    }
}
