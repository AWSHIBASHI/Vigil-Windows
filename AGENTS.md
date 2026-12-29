# Vigil 开发版

默认用中文，先确认用户要讨论、实施还是发布。这里是 Windows 客户端 Git 仓库。保留用户已有改动，不动同级日常版 `Vigil-Companion`、运行中的计时和真实用户数据。

## 开始

- 执行 `git status -sb`。接续工作时对照 `git log -3 --oneline` 与[项目状态](docs/PROJECT_STATE.md)的基线。若工作树、分支或版本已变化，先核对相关差异。没有明确任务时不自行启动路线图中的候选事项。
- 仓库根存在 `.codegraph/` 时，定位代码先用 `codegraph_explore` 或 `codegraph_node`（也可用 CLI 的 `codegraph explore` 或 `codegraph node`）。没有索引就跳过，不自行建索引。
- 按任务查[决策记录](docs/DECISIONS.md)、[产品需求](docs/PRD-v1-living.md)、[界面规范](docs/DESIGN.md)。历史计划只说明当时意图。当前实现看源码、项目文件和实际验证，用户提出的新需求单独标明。

## 修改和验证

- 维持低干扰体验。区分计时、AI 观察、个人云同步和伙伴分享的授权。测试使用合成数据、临时目录和本机回环服务。不要把私密材料写入日志、文档或提交。
- 在本目录运行 `.\scripts\check.cmd`。涉及同步、恢复或伙伴协议时使用 `.\scripts\check.cmd -Workspace`。界面改动还需查看相关截图。仅改文档可检查链接和 `git diff --check`。具体范围和单项命令见 [README](README.md)。
- `scripts\verify.cmd` 默认打包并可能覆盖根目录 `VigilDev.exe`，只在需要出包时使用。不要在仓库内复制一份源码做试验，SDK 可能递归编译重复文件。
- 结束前核对差异，说明改了什么、验证结果、遗漏和风险。影响后续工作的变动才更新[状态](docs/PROJECT_STATE.md)，已确定且影响后续取舍的结论写入[决策记录](docs/DECISIONS.md)。不要把建议记成已决定事项。
