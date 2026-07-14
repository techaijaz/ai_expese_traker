# One-time setup: portable JDK + minimal Android SDK in mobileapp/.tools/
# No Android Studio, no EAS, no system-wide install.

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Tools = Join-Path $Root '.tools'
$JdkDir = Join-Path $Tools 'jdk-17'
$SdkDir = Join-Path $Tools 'android-sdk'
$CmdlineDir = Join-Path $SdkDir 'cmdline-tools\latest'

function Expand-Zip($ZipPath, $Dest) {
  if (-not (Test-Path $Dest)) { New-Item -ItemType Directory -Path $Dest -Force | Out-Null }
  Expand-Archive -Path $ZipPath -DestinationPath $Dest -Force
}

function Remove-FileSafe($Path) {
  if (-not (Test-Path $Path)) { return }
  for ($i = 0; $i -lt 5; $i++) {
    try {
      Remove-Item $Path -Force -ErrorAction Stop
      return
    } catch {
      Start-Sleep -Seconds 2
    }
  }
  throw "Could not remove locked file: $Path. Close other terminals and retry."
}

function Download-File($Url, $Dest) {
  $tmp = "$Dest.download"
  Remove-FileSafe $tmp
  Write-Host "Downloading to $Dest ..."
  Invoke-WebRequest -Uri $Url -OutFile $tmp -UseBasicParsing
  Remove-FileSafe $Dest
  Move-Item $tmp $Dest -Force
}

New-Item -ItemType Directory -Path $Tools -Force | Out-Null

# --- JDK 17 (portable zip) ---
if (-not (Test-Path (Join-Path $JdkDir 'bin\java.exe'))) {
  Write-Host 'Downloading portable JDK 17...'
  $jdkZip = Join-Path $Tools 'jdk-17.zip'
  $jdkUrl = 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk'
  Download-File $jdkUrl $jdkZip
  $jdkExtract = Join-Path $Tools 'jdk-extract'
  if (Test-Path $jdkExtract) { Remove-Item $jdkExtract -Recurse -Force }
  Expand-Zip $jdkZip (Join-Path $Tools 'jdk-extract')
  $jdkFolder = Get-ChildItem (Join-Path $Tools 'jdk-extract') -Directory | Select-Object -First 1
  if (Test-Path $JdkDir) { Remove-Item $JdkDir -Recurse -Force }
  Move-Item $jdkFolder.FullName $JdkDir
  Remove-Item $jdkZip -Force -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $Tools 'jdk-extract') -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "JDK ready: $JdkDir"
} else {
  Write-Host 'JDK already installed.'
}

# --- Android command-line tools ---
if (-not (Test-Path (Join-Path $CmdlineDir 'bin\sdkmanager.bat'))) {
  Write-Host 'Downloading Android command-line tools...'
  $sdkZip = Join-Path $Tools 'cmdline-tools.zip'
  $sdkUrl = 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip'
  $minZipBytes = 130MB
  $useExistingZip = (Test-Path $sdkZip) -and ((Get-Item $sdkZip).Length -ge $minZipBytes)

  if (-not $useExistingZip) {
    $sdkZip = Join-Path $Tools "cmdline-tools-$(Get-Date -Format 'yyyyMMddHHmmss').zip"
    Download-File $sdkUrl $sdkZip
  } else {
    Write-Host 'Using existing cmdline-tools.zip'
  }
  $sdkExtract = Join-Path $Tools 'sdk-extract'
  if (Test-Path $sdkExtract) { Remove-Item $sdkExtract -Recurse -Force }
  Expand-Zip $sdkZip $sdkExtract
  New-Item -ItemType Directory -Path (Join-Path $SdkDir 'cmdline-tools') -Force | Out-Null
  if (Test-Path $CmdlineDir) { Remove-Item $CmdlineDir -Recurse -Force }
  Move-Item (Join-Path $sdkExtract 'cmdline-tools') $CmdlineDir
  Remove-Item $sdkZip -Force -ErrorAction SilentlyContinue
  Remove-Item $sdkExtract -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "Android CLI tools ready: $CmdlineDir"
} else {
  Write-Host 'Android CLI tools already installed.'
}

$env:JAVA_HOME = $JdkDir
$env:ANDROID_HOME = $SdkDir
$env:ANDROID_SDK_ROOT = $SdkDir
$env:Path = "$JdkDir\bin;$CmdlineDir\bin;$SdkDir\platform-tools;$env:Path"

$sdkmanager = Join-Path $CmdlineDir 'bin\sdkmanager.bat'
Write-Host 'Installing minimal Android SDK packages (one-time, ~300-500 MB)...'

$packages = @(
  'platform-tools',
  'platforms;android-35',
  'build-tools;35.0.0',
  'ndk;27.1.12297006'
)

foreach ($pkg in $packages) {
  Write-Host "  -> $pkg"
  & $sdkmanager $pkg --sdk_root=$SdkDir | Out-Host
}

Write-Host 'Accepting Android SDK licenses...'
1..50 | ForEach-Object { 'y' } | & $sdkmanager --licenses --sdk_root=$SdkDir | Out-Host

Write-Host ''
Write-Host 'Setup complete. Next:'
Write-Host '  1. Phone USB se connect karo + USB debugging ON'
Write-Host '  2. Run: npm run android:release'
