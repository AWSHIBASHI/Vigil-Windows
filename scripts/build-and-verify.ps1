[CmdletBinding()]
param(
    [switch]$CheckOnly,
    [switch]$Workspace,
    [switch]$SkipUiVerify,
    [string]$OutputDir = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

Write-Host ''
if ($CheckOnly) {
    Write-Host '=== Vigil Dev 日常检查（不发布） ===' -ForegroundColor Cyan
} else {
    Write-Host '=== Vigil Dev 一键验收与打包 ===' -ForegroundColor Cyan
}

# 1. 第 1 层：前端核心逻辑单元测试
Write-Host '[1/4] 运行前端单元测试...'
$testFiles = @(Get-ChildItem -LiteralPath tests -File -Filter '*.test.cjs' | ForEach-Object { $_.FullName })
if (!$testFiles.Count) { throw '未找到前端单元测试。' }
node --test @testFiles
if ($LASTEXITCODE -ne 0) {
    Write-Error '前端单元测试失败。'
    exit 1
}

if ($Workspace) {
    Write-Host '运行同步服务、保险库和跨项目集成测试...'
    $syncTestsProj = if (Test-Path (Join-Path $root 'sync-server\Tests\Tests.csproj')) { 'sync-server/Tests/Tests.csproj' } else { '../Vigil-Sync/Tests/Tests.csproj' }
    $vaultTestsProj = if (Test-Path (Join-Path $root 'workspace-tests\vault\Vigil-VaultTests.csproj')) { 'workspace-tests/vault/Vigil-VaultTests.csproj' } else { '../Vigil-VaultTests/Vigil-VaultTests.csproj' }
    $integrationProj = if (Test-Path (Join-Path $root 'workspace-tests\integration\Integration.csproj')) { 'workspace-tests/integration/Integration.csproj' } else { '../Vigil-IntegrationTests/Integration.csproj' }
    dotnet test $syncTestsProj -c Release
    if ($LASTEXITCODE -ne 0) { throw '同步服务测试失败。' }
    dotnet run --project $vaultTestsProj -c Release
    if ($LASTEXITCODE -ne 0) { throw '保险库测试失败。' }
    dotnet run --project $integrationProj -c Release
    if ($LASTEXITCODE -ne 0) { throw '集成测试失败。' }
}

function Get-RunningVigilPaths {
    $running = @(Get-Process VigilDev -ErrorAction SilentlyContinue)
    return @($running | ForEach-Object { try { $_.Path.ToLowerInvariant() } catch { '' } } | Where-Object { $_ -ne '' })
}

function Get-IsolatedCheckDirectory {
    param([string[]]$runningPaths)
    $candidates = @(
        (Join-Path $root 'bin\daily'),
        (Join-Path $root 'bin\check-isolated')
    )
    foreach ($cand in $candidates) {
        $candExe = (Join-Path $cand 'VigilDev.exe').ToLowerInvariant()
        if (-not ($runningPaths -contains $candExe)) {
            return $cand
        }
    }
    return Join-Path $root ("bin\check-" + (Get-Date -Format 'yyyyMMddHHmmss'))
}

function Get-PublishDirectory {
    param([string[]]$runningPaths)
    $candidates = @(
        (Join-Path $root 'release'),
        (Join-Path $root 'release-pending'),
        (Join-Path $root 'release-next')
    )
    foreach ($cand in $candidates) {
        $candExe = (Join-Path $cand 'VigilDev.exe').ToLowerInvariant()
        if (-not ($runningPaths -contains $candExe)) {
            return $cand
        }
    }
    return Join-Path $root ("release-" + (Get-Date -Format 'yyyyMMddHHmmss'))
}

# 日常构建与发布包分开，避免覆盖开发版或已验收的文件。
$runningPaths = Get-RunningVigilPaths
if ($CheckOnly) {
    if ($OutputDir) {
        $outDir = if ([System.IO.Path]::IsPathRooted($OutputDir)) { $OutputDir } else { Join-Path $root $OutputDir }
        $explicitExe = (Join-Path $outDir 'VigilDev.exe').ToLowerInvariant()
        if ($runningPaths -contains $explicitExe) {
            throw "指定的输出目录正被运行中的 VigilDev.exe 占用：$outDir"
        }
    } else {
        $dailyDir = Join-Path $root 'bin\daily'
        $outDir = Get-IsolatedCheckDirectory $runningPaths
        if ($outDir -ne $dailyDir) {
            Write-Host "      检测到 bin\daily\VigilDev.exe 正在运行，已自动切换到隔离输出目录：$outDir" -ForegroundColor Yellow
        }
    }
    $workDir = $outDir
    Write-Host "[2/4] 编译桌面端 -> $outDir ..."
    dotnet build Vigil.csproj -c Release -o $outDir
    if ($LASTEXITCODE -ne 0) { throw '桌面端构建失败。' }
} else {
    $workDir = $root
    $rootExePath = (Join-Path $root 'VigilDev.exe').ToLowerInvariant()
    $rootLocked = $runningPaths -contains $rootExePath
    $outDir = Get-PublishDirectory $runningPaths
    Write-Host "[2/4] 编译单文件发布包 -> $outDir ..."
    dotnet publish Vigil.csproj -c Release `
        -p:PublishSingleFile=true `
        -p:IncludeNativeLibrariesForSelfExtract=true `
        -p:EnableSingleFileAnalyzer=false `
        --self-contained false `
        -o $outDir
    if ($LASTEXITCODE -ne 0) {
        Write-Error 'dotnet publish 编译失败，已中止打包。'
        exit 1
    }
}

$exe = Join-Path $outDir 'VigilDev.exe'
if (-not (Test-Path $exe)) {
    Write-Error "未找到编译产物：$exe"
    exit 1
}

# 4. 第 1 层：C# 后端安全与前置规则自检
Write-Host '[3/4] 运行后端安全与规则自检 (--self-test)...'
function Invoke-VigilCheck([string]$Mode) {
    $process = Start-Process -FilePath $exe -ArgumentList $Mode -WorkingDirectory $workDir -WindowStyle Hidden -PassThru
    if (!$process.WaitForExit(120000)) {
        $process.Kill()
        throw "$Mode 检查超时。"
    }
    if ($process.ExitCode -ne 0) { throw "$Mode 退出码 $($process.ExitCode)" }
}
$selfTestFile = Join-Path $workDir 'self-test.txt'
if (Test-Path $selfTestFile) { Remove-Item $selfTestFile -Force }
Invoke-VigilCheck '--self-test'
if (-not (Test-Path $selfTestFile)) {
    Write-Error '后端自检未生成结果文件，验收失败。'
    exit 1
}
$selfRes = (Get-Content $selfTestFile -Raw).Trim()
Remove-Item $selfTestFile -Force -ErrorAction SilentlyContinue
Write-Host "      自检结果：$selfRes"
if ($selfRes -notmatch '^PASS ([1-9][0-9]*)/\1$') {
    Write-Error "后端自检未通过：$selfRes"
    exit 1
}

# 5. 第 2 层：UI 端到端自动渲染与布局溢出校验
if (-not $SkipUiVerify) {
    Write-Host '[4/4] 运行全界面端到端验证 (--verify)...'
    $errFile = Join-Path $workDir 'artifacts\error.txt'
    $checksFile = Join-Path $workDir 'artifacts\checks.txt'
    foreach ($file in @($errFile, $checksFile)) {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
    }
    Invoke-VigilCheck '--verify'
    if (Test-Path $errFile) {
        $errText = Get-Content $errFile -Raw
        Write-Error "UI 验证发生异常：$errText"
        exit 1
    }
    if (-not (Test-Path $checksFile)) {
        Write-Error 'UI 验证未产出 artifacts/checks.txt。'
        exit 1
    }
    $lines = @(Get-Content $checksFile -Encoding utf8 | Where-Object { $_.Trim() -ne '' })
    $expected = 'home','tasks','tasks_decompose','live','done','log','review','settings','settings_cloud','onboarding','manual','partner','compact'
    $expected += 'tasks_wide','live_compact','live_max','enlarged','maximized','restored','zoom150','empty','presets','preset_live'
    $expected += 'timeline_day','timeline_zoom','timeline_record'
    $expected += 'runtime_idle','runtime_compact','runtime_ai','runtime_minimal','runtime_status','runtime_fault','runtime_clear'
    $expected += 'focus_before','focus_after','focus_settings','focus_sun','focus_boat','focus_hike','focus_sky'
    $expected += 'focus_ring','focus_steps','focus_plain','focus_plant','focus_paused','focus_overtime','focus_extended','focus_hidden','focus_free'
    $actual = @($lines | ForEach-Object { ($_ -split ' ')[0] })
    foreach ($name in $expected) {
        if ($name -notin $actual) { throw "UI 验证缺少场景 $name" }
    }
    foreach ($line in $lines) {
        Write-Host "      $line"
        if (-not $line.Trim().EndsWith(',true]')) {
            Write-Error "检测到界面横向溢出或校验失败：$line"
            exit 1
        }
    }
    Write-Host "UI 结果：$checksFile"
} else {
    Write-Host '[4/4] 已跳过 UI 验证 (-SkipUiVerify)。' -ForegroundColor Yellow
}

# 6. 门禁全通过：安全更新根目录可执行程序
if ($CheckOnly) {
    Write-Host '所选检查通过，未发布或替换 VigilDev.exe。' -ForegroundColor Green
    return
}
if (-not $rootLocked) {
    Copy-Item -Force $exe (Join-Path $root 'VigilDev.exe')
    Write-Host ''
    if ($runningPaths.Count -gt 0) {
        Write-Host "全部门禁通过！已生成 $exe 并同步更新根目录 VigilDev.exe（未打断运行中的旧实例）。" -ForegroundColor Green
    } else {
        Write-Host '全部门禁通过，已更新 VigilDev.exe。' -ForegroundColor Green
    }
} else {
    Write-Host ''
    Write-Host "全部门禁通过！新版本已输出至 $exe。关闭正在运行的 VigilDev.exe 后，将其覆盖到根目录即可。" -ForegroundColor Green
}
