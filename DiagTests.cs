using System;
using System.IO;
using System.Net;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Linq;
using System.Net.Http;
using System.Text.Json;

namespace Vigil;

static class DiagTests {
    sealed class FakeModel : HttpMessageHandler {
        public int Requests;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token){
            Requests++;
            return Task.FromResult(Requests==1?
                new HttpResponseMessage(HttpStatusCode.BadRequest){Content=new StringContent("enable_thinking sk-private")}:
                new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent("""{"choices":[{"message":{"content":"ok"}}]}""")});
        }
    }

    public static void Run(string folder,Action<bool,string> check){
        var parsed=VisionEngine.ParseJudgment("""{"level":"away","activity":"私人内容","summary":"影音","basis":"主题明显无关"}""");
        check(parsed.Summary==Scene.影音&&parsed.Reason==Basis.主题明显无关,"closed model evidence");
        var unsafeResult=VisionEngine.ParseJudgment("""{"level":"related","basis":"sk-private","summary":"<script>"}""");
        check(unsafeResult.Reason==Basis.未提供&&unsafeResult.Summary==Scene.未提供,"reject untrusted evidence");
        var handler=new FakeModel();
        using var http=new HttpClient(handler);
        var trace=new VisionAttempt();
        var payload=new Dictionary<string,object>{{"enable_thinking",false}};
        var response=Task.Run(()=>VisionEngine.SendOpenAICompat(http,new Uri("https://fixture.invalid/"),
            "sk-private","fixture","test",payload,CancellationToken.None,trace)).GetAwaiter().GetResult();
        check(response=="ok"&&handler.Requests==2&&!payload.ContainsKey("enable_thinking")&&trace.Result(null)==Retry.重试成功,
            "in-memory retry after parameter rejection");
        check(trace.Result(new HttpRequestException())==Retry.重试失败,"retry failure result");
        var log=new DiagLog(folder,true);
        log.Event(Area.系统,Topic.应用启动);
        check(log.Snapshot().Single().Session==0,"software events without focus");
        log.Add(new(Area.观察,Topic.判断,Severity.错误,Fault.响应超时,Session:42,Round:1,Result:Verdict.失败));
        log.Add(new(Area.观察,Topic.判断,Session:42,Round:2,Result:Verdict.跳过,Rule:Handling.等待工作窗口));
        check(log.Snapshot()[0].Retry==Retry.无,"skipped round is not recovery");
        log.Clear().GetAwaiter().GetResult();
        for(int i=0;i<DiagLog.Limit;i++)log.Event(Area.计时,Topic.开始计时,session:i+1);
        var cfg=new EngineRequest("cloud","","custom","sk-private","",true);
        log.ModelEvent(cfg,Topic.测试连接,701,new HttpRequestException("sk-private"));
        log.ModelEvent(cfg,Topic.测试连接,245);
        log.Add(new(Area.观察,Topic.判断,Session:42,Round:1,Result:Verdict.偏离,Summary:parsed.Summary,Reason:parsed.Reason));
        log.Resolve(42,1,Handling.首次偏离);
        log.Resolve(42,1,Handling.已发出轻提醒);
        log.Pending.GetAwaiter().GetResult();
        var history=new DiagLog(folder,true);
        var rows=history.Snapshot();
        check(rows.Length==DiagLog.Limit&&rows[^1].Session==4,"bounded disk history");
        check(rows[0].Rule==Handling.首次偏离&&history.LastRound(42)==1,"round link and idempotence");
        check(rows[2].Ms==701&&rows[2].Error==Fault.无法连接服务&&rows[1].Retry==Retry.后续恢复,"model fault recovery");
        var path=Path.Combine(folder,"export.json");
        history.Export(path);
        foreach(var f in new[]{path,Path.Combine(folder,"runtime.json")}){
            string text=File.ReadAllText(f);
            check(!text.Contains("sk-private")&&!text.Contains("私人内容")&&text.Contains("主题明显无关"),"private fields excluded");
            using var doc=JsonDocument.Parse(text);
            check(doc.RootElement.GetArrayLength()==DiagLog.Limit,"structured export");
        }
        File.WriteAllText(Path.Combine(folder,"diag.log"),"legacy");
        history.Clear().GetAwaiter().GetResult();
        check(!File.Exists(Path.Combine(folder,"diag.log"))&&new DiagLog(folder,true).Snapshot().Length==0,"clear current and legacy");
        var broken=new DiagLog(path,true);
        broken.Event(Area.计时,Topic.开始计时);
        broken.Pending.GetAwaiter().GetResult();
        check(broken.Failed&&broken.Snapshot().Length==1,"disk failure retains in memory");
    }
}
