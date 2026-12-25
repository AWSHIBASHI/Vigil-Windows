param(
    [switch]$SkipUiVerify
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

Write-Host ''
Write-Host '=== Vigil Dev 一键验收与打包 ===' -ForegroundColor Cyan

# 1. 第 1 层：前端核心逻辑单元测试
Write-Host '[1/4] 运行前端单元测试 (tests/time.test.cjs)...'
node --test tests/time.test.cjs
if ($LASTEXITCODE -ne 0) {
    Write-Error '前端单元测试失败，已中止打包。'
    exit 1
}

# 2. 检查当前程序是否在运行（不强杀用户正在进行的专注计时）
$running = @(Get-Process VigilDev -ErrorAction SilentlyContinue)
$runningPaths = @($running | ForEach-Object { try { $_.Path.ToLowerInvariant() } catch { '' } } | Where-Object { $_ -ne '' })
$rootExePath = (Join-Path $root 'VigilDev.exe').ToLowerInvariant()
$rootLocked = $runningPaths -contains $rootExePath

$candidates = @(
    (Join-Path $root 'release'),
    (Join-Path $root 'release-pending'),
    (Join-Path $root 'release-next')
)
$outDir = $null
foreach ($cand in $candidates) {
    $candExe = (Join-Path $cand 'VigilDev.exe').ToLowerInvariant()
    if (-not ($runningPaths -contains $candExe)) {
        $outDir = $cand
        break
    }
}
if (-not $outDir) {
    $outDir = Join-Path $root ("release-" + (Get-Date -Format 'yyyyMMddHHmmss'))
}
if ($running.Count -gt 0) {
    Write-Host "提示：检测到 VigilDev.exe 正在运行，将安全编译到未占用的目录 $outDir 以免打断计时。" -ForegroundColor Yellow
}

# 3. 编译单文件发布包
Write-Host "[2/4] 编译单文件发布包 -> $outDir ..."
dotnet publish -c Release `
    -p:PublishSingleFile=true `
    -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:EnableSingleFileAnalyzer=false `
    --self-contained false `
    -o $outDir
if ($LASTEXITCODE -ne 0) {
    Write-Error 'dotnet publish 编译失败，已中止打包。'
    exit 1
}

$exe = Join-Path $outDir 'VigilDev.exe'
if (-not (Test-Path $exe)) {
    Write-Error "未找到编译产物：$exe"
    exit 1
}

# 4. 第 1 层：C# 后端安全与前置规则自检
Write-Host '[3/4] 运行后端安全与规则自检 (--self-test)...'
$selfTestFile = Join-Path $root 'self-test.txt'
if (Test-Path $selfTestFile) { Remove-Item $selfTestFile -Force }
Start-Process -FilePath $exe -ArgumentList '--self-test' -WorkingDirectory $root -WindowStyle Hidden -Wait
if (-not (Test-Path $selfTestFile)) {
    Write-Error '后端自检未生成结果文件，验收失败。'
    exit 1
}
$selfRes = (Get-Content $selfTestFile -Raw).Trim()
Remove-Item $selfTestFile -Force -ErrorAction SilentlyContinue
Write-Host "      自检结果：$selfRes"
if (-not $selfRes.StartsWith('PASS')) {
    Write-Error "后端自检未通过：$selfRes"
    exit 1
}

# 5. 第 2 层：UI 端到端自动渲染与布局溢出校验
if (-not $SkipUiVerify) {
    Write-Host '[4/4] 运行全界面端到端验证 (--verify)...'
    Start-Process -FilePath $exe -ArgumentList '--verify' -WorkingDirectory $root -WindowStyle Hidden -Wait
    $errFile = Join-Path $root 'artifacts\error.txt'
    if (Test-Path $errFile) {
        $errText = Get-Content $errFile -Raw
        Write-Error "UI 验证发生异常：$errText"
        exit 1
    }
    $checksFile = Join-Path $root 'artifacts\checks.txt'
    if (-not (Test-Path $checksFile)) {
        Write-Error 'UI 验证未产出 artifacts/checks.txt。'
        exit 1
    }
    $lines = Get-Content $checksFile | Where-Object { $_.Trim() -ne '' }
    if ($lines.Count -lt 10) {
        Write-Error "UI 验证条目不足（预期 >=10，实际 $($lines.Count)）。"
        exit 1
    }
    foreach ($line in $lines) {
        Write-Host "      $line"
        if (-not $line.Trim().EndsWith(',true]')) {
            Write-Error "检测到界面横向溢出或校验失败：$line"
            exit 1
        }
    }
} else {
    Write-Host '[4/4] 已跳过 UI 验证 (-SkipUiVerify)。' -ForegroundColor Yellow
}

# 6. 门禁全通过：安全更新根目录可执行程序
if (-not $rootLocked) {
    Copy-Item -Force $exe (Join-Path $root 'VigilDev.exe')
    Write-Host ''
    if ($running.Count -gt 0) {
        Write-Host "全部门禁通过！已生成 $exe 并同步更新根目录 VigilDev.exe（未打断运行中的旧实例）。" -ForegroundColor Green
    } else {
        Write-Host '全部门禁通过，已更新 VigilDev.exe。' -ForegroundColor Green
    }
} else {
    Write-Host ''
    Write-Host "全部门禁通过！新版本已输出至 $exe。关闭正在运行的 VigilDev.exe 后，将其覆盖到根目录即可。" -ForegroundColor Green
}
