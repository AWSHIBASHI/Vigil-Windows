# Vigil 开发交接

**2026-12-29 · Windows v0.5 预览版阶段收口（`main` 基线 `aeb95b5`）**　Windows 本阶段功能已全部收口合并至 `main`（项目版本 `0.5.0-preview.2`，采用 GNU GPL-3.0 协议），包含窗口自适应与首页精简、全天时间轴、单次专注 8 主题/双层进度/顶部浮条、运行控制台观察详情与分层脱敏导出，以及客户端、自托管同步服务（`sync-server/`）与跨项目测试（`workspace-tests/`）的单仓整合和 NU1903 依赖告警清零。本轮仅完成 `main` 收口与验证，未打新 tag 或发布新 Release；日常版独立保留在仓库外同级目录，未受影响。下一阶段待评审方向见[路线图](ROADMAP.md)。

## 继续上次工作

在仓库根目录运行 `git status -sb` 和 `git log -3 --oneline`，对照 [Vigil.sln](../Vigil.sln)、[Vigil.csproj](../Vigil.csproj) 和这份记录。若基线已过期，先看后续提交、未提交改动和本次需求。

**2026-12-29 运行控制台观察详情与分层脱敏导出（`aeb95b5`，已合并至 `main`）**　在 `333e5e9` 之上落地“本机默认记录详细描述与理由，对外导出默认脱敏”方案：[LocalVision.cs](../LocalVision.cs) 与 [VisionEngine.cs](../VisionEngine.cs) 新增简短客观理由 `reason`（15–40 字）与缺字段/截断非 JSON 容错、密钥掩码和长度截断；[DiagLog.cs](../DiagLog.cs) 与 [Shell.Diagnostics.cs](../Shell.Diagnostics.cs) 在 600 条上限的本机 `runtime.json` 中补充任务目标、前台应用名、键鼠无输入秒数、观察来源、具体画面、判断理由与规则决策链（连续偏离/阈值、提醒档位、冷却与最终动作），兼容迁移旧版 `runtime.json`，并支持本机偏好 `prefs.diagDetails`（默认开启，关闭退回纯枚举）与分层导出（默认脱敏剔除 `Task`/`App`/`Activity`/`Reason`，次级导出含本机明细）；[ui/runtime.js](../ui/runtime.js) 与 [ui/runtime.css](../ui/runtime.css) 实现主行简洁 + 点击/键盘展开 4 块结构化详情卡片（观察状态与上下文、画面描述、判定理由与依据、规则决策链，缺失理由显式标「未提供」），并在控制台工具区与「陪伴设置 → 数据与诊断」提供即时开关。诊断数据与 `prefs.diagDetails` 仍严格隔离于专注账本、个人云保险库与伙伴分享，不保存原始截图。已快进合并至 `main`，本轮未打包发布新 Release。

**2026-12-29 单仓整合与开源准备**　先将本轮已验收的窗口自适应、首页精简与全天时间轴、运行控制台、单次专注视觉反馈提交为 `f752ea2`；随后将原同级 `Vigil-Sync`、`Vigil-VaultTests`、`Vigil-IntegrationTests` 纯源码整合进仓内 `sync-server/` 与 `workspace-tests/`，新增 `Vigil.sln`，并在 `Vigil.csproj` 通过 `DefaultItemExcludes` 避免 SDK 递归编译。`sync-server/Vigil.Sync.csproj` 已将 `Microsoft.Data.Sqlite` 升级至 `10.0.16` 并移除了全部 `<NuGetAudit>false</NuGetAudit>`，NU1903 告警彻底清零。同步补齐了标准 GNU GPL-3.0 `LICENSE`、面向开源访客的 `README.md`（含对 `ccmilu/Vigil` 的致谢与 3 张合成数据脱敏截图）、`sync-url.example.txt` 与路径隐私清理。`scripts/build-and-verify.ps1` 支持 `-OutputDir` 及在 `bin\daily\VigilDev.exe` 被运行中实例占用时自动切换隔离输出目录。

**2026-12-29 新需求（已并入 `main`：`f752ea2`）**　Windows 窗口放大、最大化及还原时按可用空间布局。今日专注以「开始今天这一段」和「今天第一步」为主，宽屏并排，小窗顺排。明细列表移至「时间记录」，预设从「常用预设」进入。其他备选工作见[路线图](ROADMAP.md)。

**2026-12-29 首页时间轴（已并入 `main`：`f752ea2`）**　按后续需求，今日累计投入下方增加[紧凑时间轴](../ui/timeline.js)，按本地自然日从 00:00 到 24:00 展示。拖两端调整范围，拖中间平移，点彩条或用方向键选段，回车打开已归档记录。视窗只保留在内存中，缩放不影响统计。「时间记录」保留原有活跃时段和全天切换。应用构成和 AI 活动抽样沿用原有记录详情，未增加采集或存储。

**2026-12-29 运行控制台（已并入 `main`：`f752ea2`，观察详情见 `aeb95b5`）**　新增侧栏独立页面，也可从「陪伴设置 → 数据与诊断」进入。按会话开始时间查各轮观察和提醒，使用方法见 [README](../README.md#运行控制台)。本地上限 600 条，清理时一并删除旧版日志。诊断从未写入专注账本，不参与同步或分享。

**2026-12-29 单次专注视觉反馈（已并入 `main`：`f752ea2`）**　新增 8 种单次专注主题（[ui/focus.js](../ui/focus.js)、[ui/focus.css](../ui/focus.css)）与统一双层进度计算（[ui/core.js](../ui/core.js) `focusProgress` / `focusClock` / `focusPrefs`），默认自然山水风格日行轨迹。陪伴设置新增「专注外观」页（含缩略图、即时预览、时间显示、主窗进度、顶部浮条与过渡动画偏好），偏好持久化于 `prefs.focus`，计时中轻量切换不重置。顶部原生浮条（[Island.xaml](../Island.xaml)、[Island.xaml.cs](../Island.xaml.cs)）收起态即细双色进度条、不增加高度，悬停/点击展开显示时间、任务与操作；阶段变化仅视觉呈现、无声无弹窗不抢焦点；达标保持满格并支持超时继续，无时长目标正计时且不虚构百分比；偏离提醒与既有提醒偏好独立保留且不影响投入进度。跨次长期养成与更远期的 AI Agent 自创主题仅标明于 [路线图](ROADMAP.md)，尚未立项开发。

## 去哪里改

| 任务 | 代码入口 | 注意事项 |
| --- | --- | --- |
| 窗口、消息、托盘、顶部浮条 | [App.xaml.cs](../App.xaml.cs)、[Island.xaml.cs](../Island.xaml.cs) | WPF 宿主将 `ui/` 作为资源嵌入 WebView2，改 JS/CSS 后也要重新构建。 |
| 计时、复盘、任务 | [ui/core.js](../ui/core.js)、[ui/app.js](../ui/app.js)、[TaskStore.cs](../TaskStore.cs) | 区分业务计算、页面交互和 Markdown 落盘。 |
| 单次专注视觉反馈 | [ui/core.js](../ui/core.js)、[ui/focus.js](../ui/focus.js)、[ui/focus.css](../ui/focus.css)、[Island.xaml](../Island.xaml)、[Island.xaml.cs](../Island.xaml.cs) | 主窗与浮条共用 `focusProgress`；插画使用等比裁剪避免变形，隐藏窗口与减少动态效果停止过渡。 |
| 运行控制台 | [DiagLog.cs](../DiagLog.cs)、[Shell.Diagnostics.cs](../Shell.Diagnostics.cs)、[ui/runtime.js](../ui/runtime.js)、[ui/runtime.css](../ui/runtime.css) | 原生端本机默认记录脱敏兜底后的观察详情，可切纯枚举；默认导出强制剔除自由文本，前端通过 `reminderTrace` 回传完整规则链。实际同步结果在 [Shell.Cloud.cs](../Shell.Cloud.cs) 记录。 |
| 视觉模型 | [LocalVision.cs](../LocalVision.cs)、[VisionEngine.cs](../VisionEngine.cs)、[SecretStore.cs](../SecretStore.cs) | 区分模型服务、桌面采集和凭证管理。 |
| 个人云、恢复、离线包 | [ui/cloud.js](../ui/cloud.js)、[Shell.Cloud.cs](../Shell.Cloud.cs)、[CloudWorkspace.cs](../CloudWorkspace.cs)、[CloudProfiles.cs](../CloudProfiles.cs)、[Vault.cs](../Vault.cs)、[VaultData.cs](../VaultData.cs) | 恢复会涉及资料目录切换。请用临时数据验证。 |
| 伙伴共学 v2 | [ui/partner-v2.js](../ui/partner-v2.js)、[CloudApi.cs](../CloudApi.cs)、[sync-server/Partner.cs](../sync-server/Partner.cs) | `/v2/` 与 [PartnerSync.cs](../PartnerSync.cs)、`relay/` 的 `/v1/room/` 路径分开核对。 |

## 验证记录

2026-12-29 运行控制台观察详情与分层脱敏导出在分支 `feat/runtime-console-details` 通过 `.\scripts\check.cmd -Workspace` 与 `node relay/test.mjs`（退出码均为 0，检测到 `bin\daily\VigilDev.exe` 运行中自动切至隔离输出目录 `bin\check-isolated`，未发布或替换运行中实例）：前端单测 62/62（含 `tests/runtime.test.cjs` 规则链、4 块详情卡片、缺失 `reason` 显式标「未提供」、纯枚举与脱敏导出）、同步服务 8/8、保险库测试通过、跨项目联调 29 条 PASS、桌面自检 PASS 68/68（覆盖 `reason` 解析/缺失/非严格 JSON 容错、密钥掩码与截断、开关开/关落盘差异、默认脱敏导出与含明细导出、旧日志迁移及保险库隔离）、WebView2 端到端 49 个场景全部 `true`（含 `runtime_idle`、`runtime_compact`、`runtime_ai`、`runtime_minimal`、`runtime_status`、`runtime_fault`、`runtime_clear`）、`relay/test.mjs` 8/8、`git diff --check` 通过。人工核验了 `bin\check-isolated\artifacts\runtime_*.png` 的宽屏、小窗展开详情卡片及纯枚举开关态排版。测试使用合成样本与本机回环服务，未覆盖真实多模态模型在开放桌面上的多样化自由文本、真实系统导出文件对话框或跨屏 DPI 切换。

2026-12-29 单次专注视觉反馈在开发版原目录通过 `scripts\check.cmd`（退出码 0，隔离输出至 `bin\daily`，未发布或替换运行中的 `VigilDev.exe`）：前端单测 58/58（含 `tests/focus.test.cjs` 6 项边界测试）、桌面自检 PASS 53/53、WebView2 端到端 48 个场景全部 `true`、`git diff --check` 通过。结果与截图见 `bin\daily\artifacts\checks.txt` 及同目录 `focus_*.png`（含 8 种主题主窗、设置页、跨阶段前后、暂停/超时/延长/沉浸/不限时及对应收起展开顶部浮条 PNG）。测试使用隔离资料、合成计时与模拟操作，未验证真实系统减少动态效果切换、真实跨显示器 DPI 切换、长时间挂机内存/帧率或真实触屏交互。

2026-12-29 首页时间轴在开发版原目录通过 `scripts\check.cmd`，退出码 0，前端 52/52、桌面 53/53、WebView2 32 个场景。见 `bin\daily\artifacts\checks.txt` 及同目录 `timeline_day.png`、`timeline_zoom.png`、`timeline_record.png`。使用合成记录与模拟指针、键盘事件，未验证真实触屏、跨屏 DPI 或真实历史数据。

2026-12-29 控制台验收在开发版原目录完成，`scripts\check.cmd` 和 `scripts\check.cmd -Workspace` 退出码均为 0。最终工作区检查前端 48/48、桌面 53/53、WebView2 29 个场景、同步服务 8/8、保险库通过、联调 29 条 PASS。使用本机 NuGet 缓存并关闭本轮在线审计，下述既有依赖告警仍须单独处理。

`bin\daily\artifacts\checks.txt` 与同目录的 `runtime_idle.png`、`runtime_compact.png`、`runtime_ai.png`、`runtime_status.png`、`runtime_fault.png`、`runtime_clear.png` 覆盖未专注、小窗、最大化、故障恢复及计时中清理。测试使用合成判断、内存 HTTP 替身、临时资料和回环服务，未连真实模型或远端，未验证系统通知实际送达、真实导出对话框、跨屏 DPI 或长期运行。

2026-12-29 复查发现同步项目使用的 `Microsoft.Data.Sqlite 8.0.10` 经 `SQLitePCLRaw.bundle_e_sqlite3 2.1.6` 引入下述告警依赖。原版本复跑仍报 NU1903。界面验收在 `bin\daily\artifacts\` 查看本轮 checks.txt 和 PNG，包括 compact、enlarged、maximized、restored、zoom150。页面缩放不能覆盖跨显示器的系统 DPI 切换。

以下为 2026-12-28 历史记录，在 Windows x64、.NET SDK 10.0.400、Node 24.16.0 上运行 [README 中的检查](../README.md#构建与验证)。

- `.\scripts\check.cmd -Workspace` 通过。前端 46/46、桌面自检 39/39、UI 13 个场景、同步服务 8/8、保险库测试及集成程序 29 条 PASS。UI 结果在 `bin\daily\artifacts\checks.txt`。
- `node relay/test.mjs` 通过 8/8。单文件打包流程在单独的源码副本通过，未替换工作区根程序。
- **已解决（2026-12-29）**　同步服务已将 `Microsoft.Data.Sqlite` 由 `8.0.10` 升级至 `10.0.16`，并移除根客户端与集成测试中的 `<NuGetAudit>false</NuGetAudit>`。执行 `dotnet restore Vigil.sln --force-evaluate` 与 `dotnet build Vigil.sln -c Release` 为 0 警告 0 错误，NU1903（GHSA-2m69-gcr7-jv3q）已彻底消除。
- 这些结果不覆盖真实模型调用、生产环境部署、真实双机使用或长时间运行。

## 文档时效

[PRD](PRD-v1-living.md) 记录产品方向，[设计规范](DESIGN.md) 沿用视觉规则。[v0.5 方案](v0.5-companion-onboarding-spec.md) 中的中继设计和 [伙伴评审稿](partner-sync-review/00-需求目录.md) 记录不同阶段的方案。开发时按当前调用路径和测试确认已实现部分。`CHANGELOG.md` 截至 v0.4.1，不能代替预览版状态。

交接时替换本页过期内容，写明日期、基线、已完成工作、未完成事项及可复现的检查结果。对后续设计有持续影响的取舍另见[决策记录](DECISIONS.md)。
