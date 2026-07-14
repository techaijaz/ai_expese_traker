# Build release APK and install on USB-connected phone via Expo (no EAS / no cloud).

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Tools = Join-Path $Root '.tools'
$JdkDir = Join-Path $Tools 'jdk-17'
$SdkDir = Join-Path $Tools 'android-sdk'
$Adb = Join-Path $SdkDir 'platform-tools\adb.exe'

if (-not (Test-Path $Adb)) {
  Write-Host 'Portable Android tools missing. Run first:'
  Write-Host '  npm run android:setup-tools'
  exit 1
}

$env:JAVA_HOME = $JdkDir
$env:ANDROID_HOME = $SdkDir
$env:ANDROID_SDK_ROOT = $SdkDir
$env:EXPO_RELEASE_BUILD = '1'
$env:Path = "$JdkDir\bin;$SdkDir\platform-tools;$SdkDir\cmdline-tools\latest\bin;$env:Path"

Write-Host 'Checking USB device...'
& $Adb devices
$devices = (& $Adb devices | Select-String 'device$' | Where-Object { $_ -notmatch 'List of devices' })
if (-not $devices) {
  Write-Host ''
  Write-Host 'Phone detect nahi hua. Check:'
  Write-Host '  - USB data cable (charging-only cable mat use karo)'
  Write-Host '  - Developer options ON'
  Write-Host '  - USB debugging ON'
  Write-Host '  - Phone par "Allow USB debugging" popup Accept karo'
  exit 1
}

Set-Location $Root
Write-Host ''
Write-Host 'Building release APK and installing on phone (Expo + Gradle)...'
npx expo run:android --variant release --device
