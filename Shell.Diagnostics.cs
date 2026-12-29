using System;
using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace Vigil;

partial class Shell {
    long diagSession;
    int diagRound;
    bool diagPaused;
    string diagObservation = "";
    int clearGeneration;

    static readonly JsonSerializerOptions diagMessageOptions = new() {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        Converters = { new JsonStringEnumConverter() }
    };

    void TrackSession(long start, bool paused, string observation) {
        if (start != diagSession) {
            if (diagSession != 0) diag.Event(Area.计时, Topic.结束计时, session: diagSession);
            diagSession = start;
            diagObservation = "";
            diagPaused = false;
            if (start == 0) return;
            diagRound = diag.LastRound(start);
            diag.Event(Area.计时, Topic.开始计时, session: start);
        }
        if (start == 0) return;
        if (paused != diagPaused) {
            diagPaused = paused;
            diag.Event(Area.计时, paused ? Topic.暂停计时 : Topic.继续计时, session: start);
        }
        if (observation == diagObservation) return;
        diagObservation = observation;
        var topic = observation switch {
            "on" => Topic.已开启观察, "paused" => Topic.暂停观察, "idle" => Topic.无输入暂缓观察,
            "self" => Topic.等待工作窗口, _ => Topic.未启用观察
        };
        diag.Event(Area.观察, topic, session: start);
    }

    static int? OptionalInt(JsonElement d, string name) =>
        d.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out int n) ? n : null;

    static bool? OptionalBool(JsonElement d, string name) =>
        d.TryGetProperty(name, out var v) && v.ValueKind is JsonValueKind.True or JsonValueKind.False ? v.GetBoolean() : null;

    async Task Diagnostics(string type, JsonElement d) {
        try {
            switch (type) {
                case "diagState":
                    TrackSession(d.GetProperty("start").GetInt64(), d.GetProperty("paused").GetBoolean(),
                        d.GetProperty("observation").GetString() ?? "");
                    return;
                case "diagPrefs":
                    if (d.TryGetProperty("detailsEnabled", out var de) && de.ValueKind is JsonValueKind.True or JsonValueKind.False) {
                        diag.DetailsEnabled = de.GetBoolean();
                    }
                    break;
                case "diagRule":
                    if (Enum.TryParse<Handling>(d.GetProperty("rule").GetString(), out var rule) && Enum.IsDefined(rule)) {
                        AlertTier tier = AlertTier.无;
                        if (d.TryGetProperty("alertTier", out var atEl) && atEl.ValueKind == JsonValueKind.String &&
                            Enum.TryParse<AlertTier>(atEl.GetString(), out var parsedTier) && Enum.IsDefined(parsedTier)) {
                            tier = parsedTier;
                        }
                        var trace = new RuleTrace(
                            rule,
                            OptionalInt(d, "streak"),
                            OptionalInt(d, "streakLimit"),
                            tier,
                            OptionalInt(d, "cooldownSec"),
                            OptionalBool(d, "userCorrected"));
                        diag.Resolve(d.GetProperty("session").GetInt64(), d.GetProperty("round").GetInt32(), trace);
                    }
                    return;
                case "clearDiag":
                    clearGeneration++;
                    await diag.Clear();
                    Send(new { type = "diagNotice", message = diag.Failed ? "清理未完成，请检查本机目录权限" : "已清理本机运行记录" });
                    break;
                case "exportDiag":
                case "exportDiagFull": {
                    if (verify || locked) return;
                    bool includeDetails = type == "exportDiagFull";
                    var save = new SaveFileDialog {
                        Title = includeDetails ? "导出含本机明细的诊断记录（仅限本机排查）" : "导出脱敏诊断包",
                        Filter = "JSON 文件|*.json",
                        FileName = includeDetails
                            ? $"Vigil-runtime-local-details-{DateTime.Now:yyyyMMdd-HHmmss}.json"
                            : $"Vigil-runtime-sanitized-{DateTime.Now:yyyyMMdd-HHmmss}.json",
                        AddExtension = true
                    };
                    if (save.ShowDialog(this) != true) return;
                    if (!save.FileName.EndsWith(".json", StringComparison.OrdinalIgnoreCase) || File.Exists(save.FileName)) {
                        Send(new { type = "diagNotice", message = "请使用新的 .json 文件名" }); return;
                    }
                    await Task.Run(() => diag.Export(save.FileName, includeDetails));
                    Send(new {
                        type = "diagNotice",
                        message = includeDetails ? "已导出含本机明细的诊断记录（请勿公开分享）" : "已导出脱敏诊断包"
                    });
                    return;
                }
            }
            var revision = diag.Revision;
            if (d.TryGetProperty("revision", out var rev) && rev.TryGetInt32(out int current) && current == revision) return;
            var rows = diag.Snapshot();
            var detailsEnabled = diag.DetailsEnabled;
            var json = await Task.Run(() => JsonSerializer.Serialize(
                new { type = "diag", revision, rows, failed = diag.Failed, detailsEnabled }, diagMessageOptions));
            if (ready && revision == diag.Revision) web.CoreWebView2.PostWebMessageAsJson(json);
        } catch {
            if (ready) Send(new { type = "diagNotice", message = "诊断操作失败，请检查目录权限及可用空间" });
        }
    }

    async Task Judge(JsonElement d) {
        var id = d.GetProperty("id").GetString()!;
        var cfg = ParseEngine(d);
        var taskName = d.TryGetProperty("task", out var tk) && tk.ValueKind == JsonValueKind.String ? (tk.GetString() ?? "") : "";
        bool readyEngine = cfg.Engine == "cloud"
            ? secrets.Has(cfg.Provider) && !string.IsNullOrWhiteSpace(cfg.CloudModel)
            : Array.IndexOf(models, cfg.LocalModel) >= 0;
        var session = diagSession;
        var round = ++diagRound;
        var generation = clearGeneration;
        var timer = Stopwatch.StartNew();
        var trace = new VisionAttempt();

        void Record(JudgeOutcome outcome, int? idleSec = null, Exception? error = null, bool cancelled = false) {
            var result = cancelled ? Verdict.已取消 : outcome.Level switch {
                "related" => Verdict.相关, "away" => Verdict.偏离, "unknown" => Verdict.不确定,
                "skip" => Verdict.跳过, _ => Verdict.失败
            };
            var severity = cancelled ? Severity.注意 : error != null ? Severity.错误 : Severity.信息;
            var retry = cancelled ? Retry.无 : trace.Result(error);
            var source = outcome.Source != ObserveSource.无 ? outcome.Source :
                outcome.Cached ? ObserveSource.命中画面缓存 :
                outcome.Rule == Handling.系统或空白窗口 ? ObserveSource.系统或空白窗口 :
                result is Verdict.跳过 or Verdict.已取消 ? ObserveSource.跳过规则 : ObserveSource.新截图请求;
            var tier = outcome.Rule switch {
                Handling.未收到规则结果 => AlertTier.无,
                Handling.已发出轻提醒 => AlertTier.轻提醒,
                Handling.持续偏离已发出升级提醒 => AlertTier.升级提醒,
                Handling.持续偏离已提醒并请求角落卡片 => AlertTier.角落轻卡片,
                _ => AlertTier.未提醒
            };
            if (generation == clearGeneration) {
                diag.Add(new(
                    Area.观察, Topic.判断, severity, error == null ? Fault.无 : DiagLog.Classify(error),
                    session, round, DiagLog.Model(cfg), timer.ElapsedMilliseconds, result, outcome.Summary,
                    outcome.Basis, outcome.Rule, retry,
                    Task: taskName, App: outcome.App, Activity: outcome.Activity, Reason: outcome.Reason,
                    IdleSec: idleSec, Source: source, AlertTier: tier));
            }
            if (!cancelled) Send(new {
                type = "vision", id, session, round, level = outcome.Level, detail = outcome.Detail,
                activity = outcome.Activity, cached = outcome.Cached, fromRule = outcome.FromRule
            });
        }

        // WebView integration fixture. No foreground lookup, capture or network in verification.
        if (verify && d.TryGetProperty("fixture", out var sample)) {
            switch (sample.GetInt32()) {
                case 1:
                    Record(new("skip", "", Rule: Handling.窗口刚切换, App: "Edge 浏览器", Source: ObserveSource.跳过规则), idleSec: 2);
                    break;
                case 2:
                    Record(new("error", "", Rule: Handling.分析失败继续计时, App: "Zotero", Source: ObserveSource.新截图请求), idleSec: 4, error: new TimeoutException());
                    break;
                case 3:
                    Record(new("related", "", Activity: "阅读眼动文献 PDF", Summary: Scene.阅读, Basis: Basis.查找相关资料,
                        Reason: "画面正在浏览眼动文献正文与批注，与当前任务目标一致", App: "Zotero", Source: ObserveSource.新截图请求), idleSec: 1);
                    break;
                case 4:
                    Record(new("away", "", Activity: "浏览无关视频推荐页", Summary: Scene.影音, Basis: Basis.主题明显无关,
                        Reason: "屏幕显示娱乐视频播放页，与当前专注任务目标明显无关", App: "Edge 浏览器", Source: ObserveSource.新截图请求), idleSec: 3);
                    break;
                case 5:
                    // Intentionally omit reason to verify explicit "未提供" rendering without fabrication.
                    Record(new("away", "", Activity: "继续停留视频评论区", Summary: Scene.影音, Basis: Basis.主题明显无关,
                        Reason: "", App: "Edge 浏览器", Source: ObserveSource.新截图请求), idleSec: 6);
                    break;
                case 6:
                    Record(new("away", "", Activity: "在聊天软件处理杂事", Summary: Scene.沟通, Basis: Basis.正在处理其他任务,
                        Reason: "当前在聊天窗口回复其他事务，暂未回到原定任务文档", App: "微信", Source: ObserveSource.新截图请求), idleSec: 2);
                    break;
                default:
                    Record(new("related", "", Activity: "整理实验数据表格", Summary: Scene.编写, Basis: Basis.正在处理目标内容,
                        Reason: "正在编辑实验数据表并核对字段，符合当前专注目标", App: "Excel", Source: ObserveSource.新截图请求), idleSec: 1);
                    break;
            }
            return;
        }

        uint rawIdle = LocalVision.Idle();
        int idleSecNow = rawIdle == uint.MaxValue ? 0 : (int)Math.Min(rawIdle, 86400);
        var currentSnap = LocalVision.Foreground();
        var currentApp = LocalVision.FriendlyAppName(currentSnap.ProcessName);

        var skip = verify || id != permit || !active || locked ? Handling.当前无观察授权 :
            request != null ? Handling.已有请求 : IsActive || LocalVision.Self() ? Handling.等待工作窗口 :
            rawIdle >= 90 ? Handling.空闲暂停 : !readyEngine ? Handling.模型未就绪 : Handling.未收到规则结果;
        if (skip != Handling.未收到规则结果) {
            Record(new("skip", "", Rule: skip, App: currentApp, Source: ObserveSource.跳过规则), idleSec: idleSecNow);
            return;
        }

        using var run = new CancellationTokenSource();
        request = run;
        run.CancelAfter(TimeSpan.FromSeconds(25));
        JudgeOutcome outcome;
        Exception? failure = null;
        try {
            outcome = await guard.Evaluate(cfg, secrets, taskName, run.Token, trace);
        } catch (Exception ex) {
            failure = ex;
            outcome = new("error", cfg.Engine == "cloud" ? "云端暂不可用 · 继续计时" : "本机分析中断 · 继续计时",
                Rule: Handling.分析失败继续计时, App: currentApp, Source: ObserveSource.新截图请求);
        }
        bool cancelled = request != run || permit != id;
        if (request == run) request = null;
        if (cancelled) outcome = new("skip", "", Rule: Handling.会话状态改变, App: outcome.App != "" ? outcome.App : currentApp, Source: ObserveSource.跳过规则);
        else if (timer.Elapsed.TotalSeconds > 25) {
            failure = new TimeoutException();
            outcome = new("error", "分析超时 · 继续计时", Rule: Handling.超时丢弃, App: outcome.App != "" ? outcome.App : currentApp, Source: ObserveSource.新截图请求);
        }
        Record(outcome, idleSec: idleSecNow, error: cancelled ? null : failure, cancelled: cancelled);
    }
}
