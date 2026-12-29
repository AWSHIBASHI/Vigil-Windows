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
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token) {
            Requests++;
            return Task.FromResult(Requests == 1
                ? new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = new StringContent("enable_thinking sk-private") }
                : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("""{"choices":[{"message":{"content":"ok"}}]}""") });
        }
    }

    public static void Run(string folder, Action<bool, string> check) {
        // 1. ModelJudgment parsing: full JSON with reason, missing reason fallback, truncated non-JSON fallback, secret masking, length truncation.
        var parsed = VisionEngine.ParseJudgment("""{"level":"away","activity":"私人内容","summary":"影音","basis":"主题明显无关","reason":"当前画面为娱乐视频页，与论文写作目标明显无关"}""");
        check(parsed.Summary == Scene.影音 && parsed.Basis == Basis.主题明显无关 &&
            parsed.Reason == "当前画面为娱乐视频页，与论文写作目标明显无关", "model judgment reason and closed evidence");

        var missingReason = VisionEngine.ParseJudgment("""{"level":"related","activity":"阅读文献","summary":"阅读","basis":"查找相关资料"}""");
        check(missingReason.Level == "related" && missingReason.Basis == Basis.查找相关资料 && missingReason.Reason == "", "missing reason falls back to empty");

        var nullReason = VisionEngine.ParseJudgment("""{"level":"unknown","summary":"不清晰","basis":"内容不足","reason":null}""");
        check(nullReason.Level == "unknown" && nullReason.Reason == "", "null reason falls back to empty");

        var placeholderReason = VisionEngine.ParseJudgment("""{"level":"related","summary":"阅读","basis":"正在处理目标内容","reason":"未提供"}""");
        check(placeholderReason.Reason == "", "placeholder reason normalized to empty");

        var truncatedNonJson = VisionEngine.ParseJudgment("""模型结果：{"level":"related","activity":"核对数据表格","summary":"编写","basis":"正在处理目标内容","reason":"正在整理""");
        check(truncatedNonJson.Level == "related" && truncatedNonJson.Activity == "核对数据表格" &&
            truncatedNonJson.Summary == Scene.编写 && truncatedNonJson.Basis == Basis.正在处理目标内容 &&
            truncatedNonJson.Reason == "", "truncated non-JSON fallback without error");

        var unsafeResult = VisionEngine.ParseJudgment("""{"level":"related","basis":"sk-private","summary":"<script>","activity":"携带 sk-proj-1234567890abcdef 测试","reason":"令牌 Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdefghijk 与 api_key=mysecret999\n多行测试"}""");
        check(unsafeResult.Basis == Basis.未提供 && unsafeResult.Summary == Scene.未提供, "reject untrusted closed enums");
        check(!unsafeResult.Activity.Contains("sk-proj-1234567890abcdef") &&
            !unsafeResult.Reason.Contains("eyJhbGciOiJIUzI1NiJ9") &&
            !unsafeResult.Reason.Contains("mysecret999") &&
            !unsafeResult.Reason.Contains('\n'), "mask secrets and normalize whitespace in model output");

        var longText = new string('文', 180);
        var clipped = VisionEngine.ParseJudgment($$"""{"level":"related","activity":"{{longText}}","reason":"{{longText}}"}""");
        check(clipped.Activity.Length <= 24 && clipped.Activity.EndsWith('…') &&
            clipped.Reason.Length <= DiagSanitizer.MaxReasonLength && clipped.Reason.EndsWith('…'), "truncate overly long activity and reason");

        // 2. Retry trace test.
        var handler = new FakeModel();
        using var http = new HttpClient(handler);
        var trace = new VisionAttempt();
        var payload = new Dictionary<string, object> { { "enable_thinking", false } };
        var response = Task.Run(() => VisionEngine.SendOpenAICompat(http, new Uri("https://fixture.invalid/"),
            "sk-private", "fixture", "test", payload, CancellationToken.None, trace)).GetAwaiter().GetResult();
        check(response == "ok" && handler.Requests == 2 && !payload.ContainsKey("enable_thinking") && trace.Result(null) == Retry.重试成功,
            "in-memory retry after parameter rejection");
        check(trace.Result(new HttpRequestException()) == Retry.重试失败, "retry failure result");

        // 3. DiagLog core behavior, details toggle, masking, rule chain, and layered exports.
        var log = new DiagLog(folder, true);
        log.Event(Area.系统, Topic.应用启动);
        check(log.Snapshot().Single().Session == 0, "software events without focus");
        log.Add(new(Area.观察, Topic.判断, Severity.错误, Fault.响应超时, Session: 42, Round: 1, Result: Verdict.失败));
        log.Add(new(Area.观察, Topic.判断, Session: 42, Round: 2, Result: Verdict.跳过, Rule: Handling.等待工作窗口));
        check(log.Snapshot()[0].Retry == Retry.无, "skipped round is not recovery");
        log.Clear().GetAwaiter().GetResult();

        for (int i = 0; i < DiagLog.Limit; i++) log.Event(Area.计时, Topic.开始计时, session: i + 1);
        var cfg = new EngineRequest("cloud", "", "custom", "sk-private-model-1234", "", true);
        log.ModelEvent(cfg, Topic.测试连接, 701, new HttpRequestException("sk-private-12345678"));
        log.ModelEvent(cfg, Topic.测试连接, 245);

        // Detailed mode ON (default): writes Task/App/Activity/Reason with secret masking and rule trace.
        log.Add(new(Area.观察, Topic.判断, Session: 42, Round: 1, Result: Verdict.偏离,
            Summary: parsed.Summary, Basis: parsed.Basis,
            Task: "撰写论文 sk-proj-9876543210abcdef\n第三章", App: "Edge 浏览器",
            Activity: "观看娱乐视频", Reason: "画面含 Bearer secretToken998877 与任务无关",
            IdleSec: 3, Source: ObserveSource.新截图请求));
        log.Resolve(42, 1, new RuleTrace(Handling.首次偏离, Streak: 1, StreakLimit: 2, AlertTier: AlertTier.未提醒, CooldownSec: 0, UserCorrected: false));
        log.Resolve(42, 1, new RuleTrace(Handling.已发出轻提醒, Streak: 2, StreakLimit: 2, AlertTier: AlertTier.轻提醒));

        // Detailed mode OFF: subsequent observation falls back to enum-only (no Task/App/Activity/Reason).
        log.DetailsEnabled = false;
        log.Add(new(Area.观察, Topic.判断, Session: 42, Round: 2, Result: Verdict.相关,
            Summary: Scene.阅读, Basis: Basis.查找相关资料,
            Task: "私密任务名称", App: "Obsidian", Activity: "私密笔记内容", Reason: "私密判断理由",
            IdleSec: 1, Source: ObserveSource.新截图请求));
        log.Resolve(42, 2, new RuleTrace(Handling.与任务相关, Streak: 0, StreakLimit: 2, AlertTier: AlertTier.未提醒, CooldownSec: 0, UserCorrected: false));
        log.Pending.GetAwaiter().GetResult();

        var history = new DiagLog(folder, true);
        var rows = history.Snapshot();
        check(rows.Length == DiagLog.Limit && rows[^1].Session == 5, "bounded disk history");
        var round2 = rows[0];
        var round1 = rows[1];
        check(round1.Rule == Handling.首次偏离 && round1.Streak == 1 && round1.StreakLimit == 2 &&
            round1.AlertTier == AlertTier.未提醒 && history.LastRound(42) == 2, "round link, rule chain, and idempotence");
        check(round1.Task != null && round1.Task.Contains("撰写论文") && !round1.Task.Contains("sk-proj-9876543210abcdef") &&
            !round1.Task.Contains('\n') && round1.App == "Edge 浏览器" && round1.Activity == "观看娱乐视频" &&
            round1.Reason != null && !round1.Reason.Contains("secretToken998877") && round1.Reason.Contains("[已脱敏]"),
            "detailed local record saved with secret masking");
        check(round2.Summary == Scene.阅读 && round2.Basis == Basis.查找相关资料 &&
            round2.Task == null && round2.App == null && round2.Activity == null && round2.Reason == null,
            "details toggle off writes enum-only record");
        check(rows[3].Ms == 701 && rows[3].Error == Fault.无法连接服务 && rows[2].Retry == Retry.后续恢复, "model fault recovery");

        // 4. Layered export checks: default sanitized export vs full local details export.
        var sanitizedPath = Path.Combine(folder, "export-sanitized.json");
        var fullPath = Path.Combine(folder, "export-full.json");
        history.Export(sanitizedPath);
        history.Export(fullPath, includeDetails: true);

        string sanitizedText = File.ReadAllText(sanitizedPath);
        string fullText = File.ReadAllText(fullPath);
        string localRuntimeText = File.ReadAllText(Path.Combine(folder, "runtime.json"));

        foreach (var text in new[] { sanitizedText, fullText, localRuntimeText }) {
            check(!text.Contains("sk-private") && !text.Contains("sk-proj-9876543210abcdef") &&
                !text.Contains("secretToken998877") && !text.Contains("私密任务名称") && !text.Contains("私密判断理由"),
                "no unmasked secrets or opted-out text on disk or export");
            using var doc = JsonDocument.Parse(text);
            check(doc.RootElement.GetArrayLength() == DiagLog.Limit, "structured export array length");
        }

        // Default sanitized export must strip all Task/App/Activity/Reason fields and values while keeping categories and rules.
        check(!sanitizedText.Contains("撰写论文") && !sanitizedText.Contains("Edge 浏览器") &&
            !sanitizedText.Contains("观看娱乐视频") && !sanitizedText.Contains("与任务无关") &&
            !sanitizedText.Contains("\"Task\"") && !sanitizedText.Contains("\"App\"") &&
            !sanitizedText.Contains("\"Activity\"") && !sanitizedText.Contains("\"Reason\"") &&
            sanitizedText.Contains("主题明显无关") && sanitizedText.Contains("首次偏离"),
            "default sanitized export strips free-text and context fields");

        // Full local export preserves recorded details and local runtime.json remains untouched after sanitized export.
        check(fullText.Contains("撰写论文") && fullText.Contains("Edge 浏览器") &&
            fullText.Contains("观看娱乐视频") && fullText.Contains("与任务无关"),
            "full local export retains detailed fields");
        check(localRuntimeText.Contains("撰写论文") && history.Snapshot()[1].Activity == "观看娱乐视频",
            "sanitized export does not mutate local records");

        // 5. Backward compatibility with legacy runtime.json where Basis was stored in "Reason".
        var legacyDir = Path.Combine(folder, "legacy-compat");
        Directory.CreateDirectory(legacyDir);
        File.WriteAllText(Path.Combine(legacyDir, "runtime.json"),
            """[{"Module":"观察","Event":"判断","Level":"信息","Error":"无","Session":7,"Round":1,"Model":"","Result":"偏离","Summary":"影音","Reason":"主题明显无关","Rule":"首次偏离","Retry":"无","At":1700000000000}]""");
        var migrated = new DiagLog(legacyDir, true).Snapshot().Single();
        check(migrated.Basis == Basis.主题明显无关 && migrated.Reason == null, "legacy runtime.json Basis migration");

        // 6. Isolation check: Vault export/import must never include runtime.json or prefs.diagDetails.
        var isoSrc = Path.Combine(folder, "iso-src");
        var isoDst = Path.Combine(folder, "iso-dst");
        var isoTasks = Path.Combine(isoSrc, "tasks");
        Directory.CreateDirectory(isoTasks);
        var dbPath = Path.Combine(isoSrc, "sessions.json");
        File.WriteAllText(dbPath,
            """{"rows":[],"presets":[],"prefs":{"quietEnd":true,"level2Card":true,"level2Sound":false,"awayPromptMin":5,"onboardingDone":true,"diagDetails":true},"dayDigests":{},"restDays":{}}""");
        File.Copy(Path.Combine(folder, "runtime.json"), Path.Combine(isoSrc, "runtime.json"), true);
        var vaultPkg = Path.Combine(folder, "iso-vault.vigil");
        var vaultKey = Vault.NewKey();
        var vault = new Vault((_, _, _) => throw new NotSupportedException());
        vault.Export(vaultKey, dbPath, isoTasks, Array.Empty<string>(), detailed: true, vaultPkg);
        vault.Import(vaultKey, vaultPkg, isoDst);
        var importedDb = File.ReadAllText(Path.Combine(isoDst, "sessions.json"));
        check(!File.Exists(Path.Combine(isoDst, "runtime.json")) &&
            !importedDb.Contains("diagDetails") && !importedDb.Contains("观看娱乐视频") && !importedDb.Contains("主题明显无关"),
            "diagnostic records and diagDetails stay isolated from ledger vault sync");

        // 7. Clear current and legacy diag.log, and disk failure resilience.
        File.WriteAllText(Path.Combine(folder, "diag.log"), "legacy");
        history.Clear().GetAwaiter().GetResult();
        check(!File.Exists(Path.Combine(folder, "diag.log")) && new DiagLog(folder, true).Snapshot().Length == 0, "clear current and legacy");
        var broken = new DiagLog(sanitizedPath, true);
        broken.Event(Area.计时, Topic.开始计时);
        broken.Pending.GetAwaiter().GetResult();
        check(broken.Failed && broken.Snapshot().Length == 1, "disk failure retains in memory");
    }
}
