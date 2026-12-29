# Vigil for Windows

面向 Windows 的低干扰专注计时、目标管理与轻量 AI 陪伴工具（C# / .NET 10 / WPF / WebView2）。默认纯本机离线使用，按需开启本地或云端 AI 观察、端到端加密个人云同步与双人共学。

> **灵感来源与致谢（Inspiration & Credits）**
>
> 本项目灵感源自开源项目 **[ccmilu/Vigil](https://github.com/ccmilu/Vigil)**，诚挚感谢原作者关于温和专注陪伴的产品创意与设计理念。
>
> 本仓库并非直接移植，而是基于 **C# / .NET 10 / WPF / WebView2** 面向 Windows 从零独立重写的完整实现（包含桌面客户端、自托管同步服务与自动化测试套件），并新增了 Windows 原生顶部浮条、8 种单次专注视觉反馈与双层进度、首页全天紧凑时间轴、本机运行控制台、Markdown 双向目标待办、端到端加密个人云保险库与双人共学 v2 协议等特性。

---

## 界面预览

> 以下截图均由本仓库自动化验证流程使用合成测试数据生成，不包含任何真实个人记录。

| 单次专注视觉反馈与全天时间轴 | 专注外观与顶部浮条即时预览 |
| :---: | :---: |
| ![单次专注视觉反馈（日行轨迹）与全天时间轴](docs/assets/focus-sun.png) | ![专注外观设置与顶部浮条预览](docs/assets/focus-settings.png) |

![运行控制台（AI 观察轮次、模型依据与提醒审计）](docs/assets/runtime-console.png)

---

## 核心特性

- **低干扰单次专注与双层进度**：提供 8 种专注主题（日行轨迹、小船过湖、植物开花、登山旅程、昼夜变化、环形进度、分段进度、极简），严格按扣除暂停后的实际投入时间推进；搭配原生 WPF 顶部浮条，收起态为极细双色进度条、不抢焦点，支持自由计时与超时继续。
- **全天紧凑时间轴与每日复盘**：首页提供 `00:00–24:00` 缩放/平移时间轴与分段选择，串联时间记录明细、应用耗时分布、节奏观察与近七日投入趋势；自动排除手动暂停与锁屏暂停。
- **本地优先的 Markdown 目标待办**：支持三级目标树（目标 / 阶段 / 行动）与本地 `.md` 文件无损读写，支持 AI 口述拆解草稿与“先做 5 分钟”低阻力热身起步。
- **可控的 AI 陪伴与运行控制台**：计时完全独立于 AI，模型不可用时照常记录与统计；支持本机 Ollama 视觉模型或自带云端 API。侧栏「运行控制台」按轮次展示简洁主行，点击可展开 4 块结构化观察详情（观察状态与上下文、画面描述、判定理由与依据、规则决策链），缺失理由明确标注「未提供」，并支持本机详细记录开关与「导出脱敏诊断包 / 导出含本机明细」分层导出。
- **端到端加密个人云与双人共学**：配套自托管同步服务 `sync-server/`（.NET 10 Minimal API + SQLite），个人账本与 Markdown 任务在客户端本地加密后上传，支持离线加密包导入/导出与低干扰双人打卡。

---

## 隐私与数据边界

- **默认纯离线**：未开启 AI 陪伴、个人云同步或伙伴共学时，所有计时、任务与复盘数据仅保存在本机。
- **授权严格分离**：计时、AI 观察、个人云同步、伙伴分享各自拥有独立开关与授权范围；切换任务时默认回到“仅计时”。
- **AI 数据边界**：本机模式仅在本地 Ollama 中分析；云端模式仅在明确开启「AI 陪伴」时发送瞬时画面与任务名用于实时理解，不保存截图。处理敏感内容前请随时关闭观察。
- **运行诊断不出本机，对外导出默认脱敏**：运行控制台日志存于本机资料目录 `runtime.json`（最多保留 600 条），独立于专注账本，绝不上传云端、不参与伙伴分享，也不保存原始截图。本机默认记录经过长度上限截断与密钥样式掩码保护的观察上下文、具体画面与简短客观理由（可在控制台工具区或「陪伴设置 → 数据与诊断」随时切换为纯枚举模式）；默认「导出脱敏诊断包」强制剔除所有自由文本与上下文字段（`Task`/`App`/`Activity`/`Reason`），次级「导出含本机明细」仅限本机排查。
- **凭证与数据存放**：本机开发版数据目录位于 `%LocalAppData%\VigilCompanionDev`（恢复后可能切换资料子目录）。请勿公开或提交 `sessions.json`、`secrets.dat`、`sync-url.txt` 或个人恢复密钥。

---

## 单仓结构（Monorepo）

```text
.
├── Vigil.sln                    # 统一解决方案（客户端 + 同步服务 + 自动化测试）
├── Vigil.csproj                 # Windows 桌面客户端（.NET 10 / WPF / WebView2）
├── App.xaml.cs / Island.xaml*   # 宿主窗口、系统托盘与原生顶部浮条
├── ui/                          # 离线前端资源（无外部 CDN 依赖）
├── tests/                       # 前端核心逻辑单元测试（Node test runner）
├── sync-server/                 # 自托管同步服务（.NET 10 Minimal API + SQLite + xUnit Tests）
├── workspace-tests/
│   ├── vault/                   # 端到端加密保险库与离线包测试
│   └── integration/             # 客户端 + 同步服务闭环联调测试（含回环 HTTP 恢复/配对/删除）
├── relay/                       # 旧版 Cloudflare Workers 中继（仅维护 v1 协议）
├── bench/                       # 视觉模型离线基准测试脚本与合成样本
├── scripts/                     # 日常检查（check.cmd）与验收打包（verify.cmd）脚本
├── docs/                        # 产品规格、设计规范、架构决策、状态交接与截图资源
├── sync-url.example.txt         # 自定义同步服务地址配置示例
└── LICENSE                      # GNU GPL-3.0 开源协议
```

---

## 快速开始

### 环境要求

- Windows 10 / 11 (x64)
- [.NET 10 SDK](https://dotnet.microsoft.com/)（仅运行框架依赖发布包时需 .NET 10 Desktop Runtime）
- [Node.js](https://nodejs.org/)（推荐 20 LTS / 24+，用于运行前端单元测试）
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)（Windows 11 默认内置）

### 本地运行

在仓库根目录打开 PowerShell：

```powershell
# 还原并编译完整解决方案（客户端 + 同步服务 + 全部测试工程）
dotnet build Vigil.sln -c Release

# 启动 Windows 桌面客户端（会访问本机开发版资料目录）
dotnet run --project Vigil.csproj
```

如需在本机调试个人云或双人共学，可参考 [sync-server/README.md](sync-server/README.md) 启动本地回环同步服务；自定义远端同步地址请参考 [sync-url.example.txt](sync-url.example.txt)（按 `VIGIL_SYNC_URL` → 用户数据目录 `sync-url.txt` → 程序目录 `sync-url.txt` → 默认 `http://127.0.0.1:5189` 优先级解析，远程地址强制要求 HTTPS）。

---

## 构建与验证

日常检查与全量工作区验证均使用隔离临时资料、合成数据与本机回环服务，不修改真实个人资料，也不需要配置真实 API Key 或远端账号。

| 目的 | 命令 | 覆盖范围 |
| --- | --- | --- |
| 日常验收 | `.\scripts\check.cmd` | 全部 `tests/*.test.cjs`、Release 构建、`--self-test`、`--verify`（49 个 WebView2 场景）。若 `bin\daily\VigilDev.exe` 正在运行会自动切至隔离输出目录。 |
| 完整工作区验证 | `.\scripts\check.cmd -Workspace` | 在日常验收基础上追加 `sync-server/Tests`、`workspace-tests/vault` 与 `workspace-tests/integration`。 |
| 指定隔离输出目录 | `.\scripts\check.cmd -Workspace -OutputDir bin\check-isolated` | 显式指定构建与验证输出目录。 |
| 跳过 UI 验证 | `.\scripts\check.cmd -SkipUiVerify` | 仅跑前端单测、编译与后端 `--self-test`。 |
| 前端单测 | `node --test tests/*.test.cjs` | 计时、时间轴、任务、伙伴、运行控制台、专注视觉反馈纯逻辑测试。 |
| 旧版中继测试 | `node relay/test.mjs` | 独立验证旧版 `relay/` 协议。 |
| 打包单文件发布包 | `.\scripts\verify.cmd` | 发布单文件到 `release/`（或备用目录），通过全部门禁后按安全条件更新根目录程序。 |

---

## 项目文档

- [项目状态与交接](docs/PROJECT_STATE.md)
- [架构与产品决策记录](docs/DECISIONS.md)
- [界面与交互设计规范](docs/DESIGN.md)
- [路线图](docs/ROADMAP.md)
- [自托管同步服务说明](sync-server/README.md)
- [模型与设备调研](docs/model-hardware.md) · [对照试验](docs/evaluation.md)

---

## 开源协议

本项目基于 **GNU General Public License v3.0 (GPL-3.0)** 开源，详见 [LICENSE](LICENSE)。
