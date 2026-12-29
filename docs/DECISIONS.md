# Vigil 决策记录

以下条目整理于 2026-12-28。标注“现行”的条目依据现有实现或规格；“开发约定”说明本次工作区配置。新增条目时写明依据、原因和影响范围。改变结论时保留原有理由并注明替代项。

## 01 · 日常版与开发版分离（现行）

开发和测试不应打断日常专注计时。开发版使用独立进程、单实例标识和本地资料目录，开发默认在本仓库进行。共用的本地模型与 GPU 仍会相互争用。见 [README](../README.md) 和 [启动入口](../App.xaml.cs)。

## 02 · 计时独立于 AI 观察（现行）

用户可以在模型不可用时继续记录工作。开始观察要有明确选择，切换任务后重新从仅计时开始。修改 [ui/app.js](../ui/app.js) 的 `ai`、`finishRecord`、`switchTask` 时同时检查暂停、纠正偏离和切换流程。界面遵循[低干扰规范](DESIGN.md)，未配对时保留单人体验。

## 03 · 个人恢复与伙伴授权分开（现行）

换机恢复要保留原资料，避免空白新设备覆盖原账本。个人云副本和伙伴关系的生命周期不同。核对 [CloudProfiles](../CloudProfiles.cs)、[CloudWorkspace](../CloudWorkspace.cs) 以及 [workspace-tests/integration/Program.cs](../workspace-tests/integration/Program.cs) 的恢复、接管与删除场景。不要用真实用户资料演练。

## 04 · 同步地址可配置（现行）

为了让不同环境复用客户端，[CloudApi.ResolveServer](../CloudApi.cs) 依次检查 `VIGIL_SYNC_URL`、用户数据根目录和程序目录的 `sync-url.txt`，默认回环地址为 `http://127.0.0.1:5189`。远程地址须通过 HTTPS 校验。本地同步服务（[sync-server/](../sync-server/)）仅监听 IPv4 回环地址。客户端可以配置地址不代表已有公网服务。

## 05 · 检查和打包分开（开发约定）

日常运行 [check.cmd](../scripts/check.cmd)，把构建和测试结果放在 `bin/daily/`。出包才运行 [verify.cmd](../scripts/verify.cmd)。这样检查未发布的修改时仍能保留上一次打包的程序。跨项目测试显式使用 `-Workspace`，单独检出客户端时也能完成桌面端检查。

## 06 · 运行诊断独立保存在本机（2026-12-29）

按已确认的运行控制台需求，诊断信息不进入专注账本、云副本或伙伴分享。使用既有观察授权和轮次，不增加采集。模型的简短依据只接收固定类别，缺失时明示。提醒结果由执行提醒的同一套规则产生。错误按类型映射，禁止将原始文本、截图、凭证或用户内容写入日志。见 [本机诊断](../DiagLog.cs) 和 [观察桥接](../Shell.Diagnostics.cs)。

## 07 · 单次专注视觉反馈与双层进度（2026-12-29）

单次专注保留 8 种可选主题（日行轨迹、小船过湖、植物开花、登山旅程、昼夜变化、环形进度、分段进度、极简），均按当次扣除暂停后的实际投入时间（`stats(r).spent`）独立驱动，默认沿用自然山水风格的日行轨迹。主窗与顶部浮条共用 [ui/core.js](../ui/core.js) 的 `focusProgress` 计算：深色严格表示真实投入比例，浅色指向下一自动阶段终点，跨阶段平滑延伸约 0.6 秒；5、10、15、20、25、30、45、60、90、120 分钟分别按 1、2、3、5、5、5、5、10、10、10 分钟分段，自定义时长均分避免极短尾段。环形与分段主题直接承载双色，不叠加额外进度条。桌面顶部浮条收起时即细进度条、不增加高度，悬停或点击展开查看时间、任务与操作；阶段变化仅视觉呈现，默认无声无弹窗不抢焦点；达标保持满格并允许超时继续，无时长目标正计时且不虚构百分比；偏离提醒与既有提醒偏好独立保留且不影响投入进度。专注外观偏好保存在本机 `prefs.focus`，计时中轻量切换不重置，隐藏窗口或系统减少动态效果时停止过渡。未来并存的跨次长期养成及更远期 AI Agent 自创主题仅记入 [路线图](ROADMAP.md)，本轮不实现。

## 08 · 单仓整合、GPL-3.0 协议与依赖安全审计（2026-12-29）

将客户端、自托管同步服务（[sync-server/](../sync-server/)）与跨项目自动化测试（[workspace-tests/](../workspace-tests/)）整合进同一 Git 仓库并由 [Vigil.sln](../Vigil.sln) 统一管理；根 [Vigil.csproj](../Vigil.csproj) 通过 `DefaultItemExcludes` 显式排除子项目目录，避免 .NET SDK 递归编译。开源协议采用标准 GNU GPL-3.0（[LICENSE](../LICENSE)），并在 [README](../README.md) 顶部明确致谢灵感来源 `ccmilu/Vigil`。同步服务依赖 `Microsoft.Data.Sqlite` 已升级至 `10.0.16`，恢复全仓 NuGet 审计（移除 `<NuGetAudit>false</NuGetAudit>`）以彻底消除 NU1903。日常验收脚本 [build-and-verify.ps1](../scripts/build-and-verify.ps1) 在检测到 `bin\daily\VigilDev.exe` 正在运行时自动回退至隔离输出目录，保证验收不中断运行中的实例。
