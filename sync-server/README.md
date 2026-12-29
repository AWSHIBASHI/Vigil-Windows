# Vigil Sync 本机联调

独立的 .NET 10 Minimal API + SQLite 服务，限两名测试用户、同一时间一对伙伴。在此目录执行命令。只允许 IPv4 回环地址，默认 http://127.0.0.1:5189 。不提供公网入口、TLS、远端备份或部署配置。

## 运行

先执行 `dotnet test Tests -c Release`。每个测试使用独立临时数据库、本机随机端口及随机凭证，无需配置账户。覆盖登录恢复、对象和版本隔离、重复提交、只读接管、配对、撤回、解绑、重启回收、会话续期、加密备份解密及篡改拒收。

手动测试用 PowerShell 在独立窗口启动，临时目录和两份激活码只在本机生成。

```powershell
$folder = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([Guid]::NewGuid().ToString('N')))
$env:VIGIL_DB = Join-Path $folder.FullName 'demo.sqlite'
$env:VIGIL_USER1 = 'alice'
$env:VIGIL_USER2 = 'bob'
$env:VIGIL_CODE1 = [Guid]::NewGuid().ToString('N')
$env:VIGIL_CODE2 = [Guid]::NewGuid().ToString('N')
$env:ASPNETCORE_URLS = 'http://127.0.0.1:5189'
dotnet run --no-launch-profile
```

首次启动后可按 Ctrl+C，单独将各自的环境变量值复制进本机虚构用户的激活表单，重启时仅需保留原 VIGIL_DB 绝对路径。示例 `Set-Clipboard -Value $env:VIGIL_CODE1`。测试后清除剪贴板及临时凭证。请勿将环境变量、数据库、私钥、激活码、恢复码写进仓库或截屏。请勿将本机调试接口转发到公网。

- 用户名为 1–32 位小写 ASCII 字母、数字、下划线或短横线。两组激活码必须不同，16–256 字符。密码为 8–256 字符。访问 GET /health 可检查 service=vigil-sync、protocol=2。
- 首次激活签发主写会话和一次性密码恢复码。登录只读，接管需当前版本号和密码。会话有效期七天，活跃使用时每天续期。退出主写、重置密码、接管会吊销旧分享会话。清除个人云副本会将当前主写降为只读，双人卡片保留。
- 个人对象和清单使用标准 Base64，解码大小各限 8 MiB、16 MiB，每版最多 50,000 个对象。个人对象及清单合计限 512 MiB，预留磁盘 2 GiB。服务端将内容视为不透明字节，无法验证上传端确实完成了加密。版本号按账户递增。首次提交基准为 0。
- 每次启动及运行中每小时清理。保留最新完整版本和 30 天历史，回收未引用且创建超过一天的对象。幂等回执保留 90 天，删除标记单独留存。双人数据按北京时间保留含今天 30 天，撤回保留空卡版本，在场仅内存 180 秒。请求规则与示例见 Tests 目录。

## 独立备份

另行准备至少 3072 位 RSA 密钥对。导出端只持有 PEM 公钥，在有 VIGIL_DB 的环境执行。输出文件必须不存在。

```powershell
dotnet run --no-launch-profile -- backup public.pem snapshot.backup
```

离线核验机持有私钥，执行下列命令。退出码 0 表示加密帧、结束标记、个人版本及对象引用检查通过。

```powershell
dotnet run --no-launch-profile -- verify-backup private.pem snapshot.backup
```

导出使用一致的 SQLite 只读事务，先校验完整性和外键，再分行加密写出。低峰执行，期间可能阻塞写入。备份使用 RSA-OAEP-SHA256 封装独立 AES-256-GCM 密钥。只含已激活账户归属、当前完整版本及引用对象、密钥封装、已配对资料、窗口内双人数据和删除标记。无登录校验值、邀请、在场、旧版本或会话。核验不会覆盖或恢复任何数据库，不能证明备份来源或新旧顺序。

上线前另需在隔离机演练恢复与重新授权，单独保存最新撤销记录，阻止旧副本复活已删资料。计划每日北京时间 03:00 导出并外传，核对远端摘要后滚动保留 30 天，超过 26 小时未成功要告警。轮换公钥后保留相应旧私钥直到旧包全部过期。这些外部任务、独立撤销清单、整库回灌和灾备演练均未自动执行。
