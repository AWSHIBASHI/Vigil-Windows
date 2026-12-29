using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace Vigil;

// Only closed vocabularies, times and counters cross the diagnostic boundary.
// Never pass a task, activity, response, exception message or arbitrary model ID to storage.
enum Area { 系统, 配置, 存储, 计时, 观察, 模型, 同步, 伙伴, 诊断 }
enum Severity { 信息, 注意, 错误 }
enum Topic {
    应用启动, 后台服务就绪, 应用退出, 加载配置, 读取本机资料, 保存账本, 处理任务文件, 更新凭证,
    开始计时, 暂停计时, 继续计时, 结束计时, 未启用观察, 已开启观察, 暂停观察, 无输入暂缓观察, 等待工作窗口,
    判断, 本机模型列表, 未发现视觉模型, 测试连接, 复盘, 拆解, 每日摘要,
    自动同步, 手动同步, 启用同步, 暂停同步, 同步服务检测, 资料迁移, 账号操作, 伙伴请求, 读取历史
}
enum Fault {
    无, 无法连接服务, 响应超时, 请检查授权, 请求参数不兼容, 接口或模型不存在, 限流或额度不足,
    服务返回异常, 返回格式异常, 读写失败请检查磁盘, 请检查文件权限, 资料校验失败, 状态冲突, 操作未完成
}
enum Verdict { 无, 相关, 偏离, 不确定, 跳过, 失败, 已取消 }
enum Handling {
    未收到规则结果, 与任务相关, 信息不足, 首次偏离, 提醒冷却中, 已由用户纠正, 已发出轻提醒,
    持续偏离已发出升级提醒, 持续偏离已提醒并请求角落卡片, 沿用缓存, 系统或空白窗口,
    窗口刚切换, 等待工作窗口, 当前无观察授权, 已有请求, 模型未就绪, 空闲暂停, 分析失败继续计时,
    会话状态改变, 超时丢弃
}
enum Scene { 未提供, 阅读, 编写, 编程, 检索, 沟通, 影音, 游戏, 其他, 不清晰 }
enum Basis { 未提供, 正在处理目标内容, 查找相关资料, 主题明显无关, 正在处理其他任务, 内容不足, 遮挡或加载中 }
enum Retry { 无, 重试成功, 重试失败, 后续恢复 }

record DiagEntry(Area Module, Topic Event, Severity Level = Severity.信息, Fault Error = Fault.无,
    long Session = 0, int Round = 0, string Model = "", long? Ms = null,
    Verdict Result = Verdict.无, Scene Summary = Scene.未提供, Basis Reason = Basis.未提供,
    Handling Rule = Handling.未收到规则结果, Retry Retry = Retry.无) {
    public long At { get; init; } = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
}

sealed class DiagLog {
    public const int Limit = 600;
    static readonly JsonSerializerOptions format = new() {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter(allowIntegerValues:false) }
    };
    static readonly HashSet<string> known = new(VisionEngine.Presets.SelectMany(p=>p.Models).Select(m=>m.Id)) {
        "qwen3.5:2b-q4_K_M","qwen3.5:2b","qwen3.5:4b","qwen3.5:9b","qwen3-vl:2b","qwen3-vl:4b",
        "qwen3-vl:8b","qwen2.5vl:3b","qwen2.5vl:7b","llava:latest","gemma3:4b"
    };
    public static string Model(bool cloud,string id) =>
        (cloud?"云端 · ":"本机 · ")+(known.Contains(id)?id:"其他模型（名称隐藏）");
    public static string Model(EngineRequest cfg) =>
        cfg.Engine=="cloud"?Model(true,cfg.CloudModel):Model(false,cfg.LocalModel);

    static readonly HashSet<string> modelLabels = new(known.Append("").SelectMany(id=>new[]{Model(true,id),Model(false,id)})) { "" };

    public static Fault Classify(Exception e) => e switch {
        OperationCanceledException or TimeoutException => Fault.响应超时,
        HttpRequestException { StatusCode:null } => Fault.无法连接服务,
        HttpRequestException or CloudFault => (e is CloudFault c ? c.Status : (int)((HttpRequestException)e).StatusCode!) switch {
            401 or 403 => Fault.请检查授权, 400 => Fault.请求参数不兼容, 404 => Fault.接口或模型不存在,
            409 => Fault.状态冲突, 429 => Fault.限流或额度不足, _ => Fault.服务返回异常
        },
        UnauthorizedAccessException => Fault.请检查文件权限,
        InvalidDataException or JsonException or KeyNotFoundException => Fault.返回格式异常,
        IOException => Fault.读写失败请检查磁盘,
        System.Security.Cryptography.CryptographicException => Fault.资料校验失败,
        _ => Fault.操作未完成
    };

    readonly string file, legacy;
    readonly bool persist;
    readonly object gate = new();
    readonly List<DiagEntry> entries = new();
    Task writer = Task.CompletedTask;
    bool writing, dirty, removeLegacy;
    int revision;
    volatile bool failed;
    public bool Failed => failed;
    public int Revision { get { lock(gate) return revision; } }
    public Task Pending { get { lock(gate) return writer; } }

    public DiagLog(string folder,bool persist) {
        this.persist=persist;
        file=Path.Combine(folder,"runtime.json");
        legacy=Path.Combine(folder,"diag.log");
        if(!persist)return;
        try {
            if(File.Exists(file)){
                if(new FileInfo(file).Length>2_000_000)throw new InvalidDataException();
                var history=JsonSerializer.Deserialize<DiagEntry[]>(File.ReadAllBytes(file),format);
                foreach(var row in history!.TakeLast(Limit)){
                    if(!modelLabels.Contains(row.Model))
                        continue;
                    entries.Add(row);
                }
            }
        } catch { Add(new(Area.诊断,Topic.读取历史,Severity.错误,Fault.资料校验失败)); }
    }

    public DiagEntry[] Snapshot(){lock(gate)return entries.AsEnumerable().Reverse().ToArray();}
    public void Export(string path){
        var rows=Snapshot();
        using var stream=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None);
        JsonSerializer.Serialize(stream,rows,format);
    }
    public void Event(Area area,Topic topic,Exception? error=null,long session=0){
        Add(new(area,topic,error==null?Severity.信息:Severity.错误,error==null?Fault.无:Classify(error),session));
    }
    public void ModelEvent(EngineRequest cfg,Topic topic,long ms,Exception? error=null,VisionAttempt? trace=null){
        Add(new(Area.模型,topic,error==null?Severity.信息:Severity.错误,error==null?Fault.无:Classify(error),
            Model:Model(cfg),Ms:ms,Retry:trace?.Result(error)??Retry.无));
    }
    public void Add(DiagEntry row){
        if(!modelLabels.Contains(row.Model))row=row with {Model=""};
        lock(gate){
            // Repeated 5s ledger saves should not evict observation history.
            static bool ActualCall(DiagEntry item) =>
                item.Rule is not (Handling.沿用缓存 or Handling.系统或空白窗口)
                && item.Result is Verdict.相关 or Verdict.偏离 or Verdict.不确定 or Verdict.失败;
            var prior=entries.LastOrDefault(x=>x.Module==row.Module && x.Event==row.Event &&
                x.Model==row.Model && (row.Event!=Topic.判断 || x.Session==row.Session && ActualCall(x)));
            if(row.Event==Topic.保存账本 && prior?.Error==row.Error && row.At-prior.At is >=0 and <300000)return;
            if(prior?.Level==Severity.错误 && row.Level==Severity.信息 && row.Retry==Retry.无 &&
                (row.Event!=Topic.判断||ActualCall(row)))row=row with {Retry=Retry.后续恢复};
            entries.Add(row);
            if(entries.Count>Limit)entries.RemoveAt(0);
            Changed();
        }
    }
    public int LastRound(long session){
        lock(gate)return entries.Where(x=>x.Session==session).Select(x=>x.Round).DefaultIfEmpty().Max();
    }
    public void Resolve(long session,int round,Handling rule){
        lock(gate){
            int i=entries.FindLastIndex(x=>x.Event==Topic.判断&&x.Session==session&&x.Round==round);
            if(i<0||entries[i].Rule!=Handling.未收到规则结果)return;
            entries[i]=entries[i] with { Rule=rule };
            Changed();
        }
    }
    public Task Clear(){
        lock(gate){
            entries.Clear();
            removeLegacy=true;
            Changed();
            return writer;
        }
    }
    // A single background writer coalesces bursts. No disk I/O under the producer lock.
    void Changed(){
        revision++;
        if(!persist)return;
        dirty=true;
        if(writing)return;
        writing=true;
        writer=Task.Run(Flush);
    }
    void Flush(){
        while(true){
            DiagEntry[] batch;
            bool clear;
            lock(gate){
                if(!dirty){writing=false;return;}
                dirty=false;
                batch=entries.ToArray();
                clear=removeLegacy;
            }
            bool previousFailure=failed;
            try {
                if(clear){File.Delete(file);File.Delete(file+".tmp");File.Delete(legacy);}
                if(batch.Length>0){
                    File.WriteAllBytes(file+".tmp",JsonSerializer.SerializeToUtf8Bytes(batch,format));
                    File.Move(file+".tmp",file,true);
                }
                failed=false;
            }catch{failed=true;}
            lock(gate){
                if(clear&&!failed&&!dirty)removeLegacy=false;
                if(failed!=previousFailure)revision++;
            }
        }
    }
}
