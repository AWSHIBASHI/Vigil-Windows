# Vigil v0.5 伴侣结伴共学中继（Cloudflare Workers）

专为 Vigil **1v1 伴侣结伴共学**设计的极简零运维中继服务：

- **永久免费**：仅使用 Cloudflare Workers + KV 免费额度（每日 100,000 次读 / 1,000 次写，2 人使用绰绰有余）。
- **零依赖、无账号系统**：通过 `X-Room-Auth`（客户端基于房间密钥派生的 SHA-256 摘要）做恒定时间鉴权。
- **服务端二次隐私白名单清洗**：`PUT /day` 仅保留 L1+L2 允许字段，自动丢弃 `apps`、`events`、`screenshot`、本地路径等任何未知或敏感字段。

---

## 3 步完成部署（约 2 分钟）

前置条件：已安装 **Node.js 18+**，并拥有一个免费 [Cloudflare](https://dash.cloudflare.com/) 账号。

### 第 1 步：登录 Cloudflare

在终端进入本目录并登录 Wrangler：

```bash
cd relay
npx wrangler login
```

浏览器弹出授权页后点击 **Allow** 即可。

### 第 2 步：创建 KV 命名空间并填入 `id`

执行以下命令创建 KV 存储空间：

```bash
npx wrangler kv namespace create VIGIL_RELAY
```

终端会打印类似输出：

```json
{
  "binding": "VIGIL_RELAY",
  "id": "0123456789abcdef0123456789abcdef"
}
```

复制其中的 `"id"` 值，打开 `wrangler.jsonc`，替换掉 `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` 并保存。

### 第 3 步：一键部署并填入 Vigil

```bash
npx wrangler deploy
```

部署成功后终端会输出专属中继地址，例如：

```text
https://vigil-partner-relay.<你的子域>.workers.dev
```

1. 可选验证：浏览器访问 `https://vigil-partner-relay.<你的子域>.workers.dev/health`，返回 `{"ok":true,"service":"vigil-partner-relay","version":1}` 即表示在线。
2. 打开 Vigil → **「结伴共学」** → 粘贴该中继地址 → 点击 **测试连通**，即可生成加密邀请口令发给 TA。

---

## 接口与自动过期策略

| 路由 | 方法 | 体积上限 | KV 自动过期 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `/health` | `GET` | — | — | 健康检查（免鉴权） |
| `/v1/room/:roomId/presence/:memberId` | `PUT` | 2 KB | 180 秒 | 实时轻在场状态（仅 `host` / `guest`） |
| `/v1/room/:roomId/day/:date/:memberId` | `PUT` | 24 KB | 30 天 | 每日 L1+L2 白名单摘要与最多 40 段记录 |
| `/v1/room/:roomId/snapshot?date=...&days=...` | `GET` | — | — | 并行拉取双人在场、最多 14 天日报与当日回应 |
| `/v1/room/:roomId/react` | `POST` | 2 KB | 30 天 | 晚间轻量正向贴纸（≤ 24 字）与鼓励（≤ 120 字） |

- 房间鉴权元数据（`room:<roomId>:meta`）在首次 `PUT` 时自动登记，保留 90 天并在持续活跃时自动续期。

---

## 本地单元测试

零外部依赖，直接使用 Node.js 运行完整接口与隐私清洗测试：

```bash
node test.mjs
```
