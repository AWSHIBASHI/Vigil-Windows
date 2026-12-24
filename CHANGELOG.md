# 变更日志（CHANGELOG）

本项目遵循语义化版本号（`主版本.次版本.修订号`），与 Git 标签（`v0.x.y`）一一对应。

## [v0.2.1] - 2026-12-25

### 修复
- 修复切换硅基流动纯非思考模型（如 `Qwen/Qwen3-VL-8B-Instruct`）时因附带 `enable_thinking: false` 返回 `400` 的问题。
- 为云端调用新增模型级参数判断与自动降级重试记忆：遇到不支持 `enable_thinking` 的任意模型时自动去掉参数并无缝重试。

### 优化与工程底座
- 调整硅基流动预设模型排序，将响应更快的 `Qwen/Qwen3-VL-8B-Instruct`、`Qwen/Qwen3.5-9B` 与 `Qwen/Qwen3-VL-30B-A3B-Instruct` 置前，并为免费的 `Qwen/Qwen3.5-4B` 标明“高峰易排队”。
- 新增本地 Git 仓库管理、完善 `.gitignore` 防密钥/数据误提交。
- 新增一键验收与打包脚本（`scripts/verify.cmd`、`scripts/build-and-verify.ps1`）及本变更日志。
- 新增心智模型对齐后的活 PRD 文档（`docs/PRD-v1-living.md`）。

### 验证
- 前端单测 9/9 通过；后端安全与规则自检 13/13 通过；全界面端到端校验 8/8 通过。

---

## [v0.2.0] - 2026-12-25

### 新增
- 支持 **本地 Ollama + 国产云端视觉 API** 双引擎架构，主界面计时区提供轻量 `[本地 | 云端]` 切换，顶部灵动岛保持克制不加切换按钮。
- 内置硅基流动、阿里云百炼（北京）、DeepSeek 官方及自定义 OpenAI 兼容预设，默认开启「绕过系统代理直连国内接口」以避免开 VPN 超时。
- 云端 API Key 使用 Windows 本机 DPAPI 加密独立存储于 `secrets.dat`，不写入明文 `sessions.json`；切向云端前提供明确隐私告知。
- 新增「测试连接」功能（仅发送内置虚构样图，不截取真实桌面）。
- 新增纯 C# 基础前置规则：过滤系统设置/锁屏/新标签页/空白页，增加切屏 8 秒稳定期与 64-bit dHash 静态画面去重（`away` 绝不复用）。
- 配套交付第二阶段模型实测与国产云端报告（`docs/phase2-local-vs-cloud-report.md`）与离线费用计算器（`docs/cost-calculator.html`）。

---

## [v0.1.0] - 2026-12-25

### 新增
- 从零建立独立的 Windows 开发副本（`Vigil-Companion-Dev`），与日常版（`Vigil-Companion`）在进程名、单实例互斥锁、托盘标识与本机数据目录上完全隔离。
- 实现任务计时、预计时长、不限时记录、顶部悬浮灵动岛、本地 Ollama 视觉观察与复盘、每日时间轴与近七天统计。
