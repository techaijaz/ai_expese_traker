# Build debug APK only (no phone required). Install manually via USB/wireless later.

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Tools = Join-Path $Root '.tools'
$JdkDir = Join-Path $Tools 'jdk-17'
$SdkDir = Join-Path $Tools 'android-sdk'
$Adb = Join-Path $SdkDir 'platform-tools\adb.exe'
$Apk = Join-Path $Root 'android\app\build\outputs\apk\debug\app-debug.apk'

if (-not (Test-Path $Adb)) {
  Write-Host 'Portable Android tools missing. Run first:'
  Write-Host '  npm run android:setup-tools'
  exit 1
}

$env:JAVA_HOME = $JdkDir
$env:ANDROID_HOME = $SdkDir
$env:ANDROID_SDK_ROOT = $SdkDir
$env:Path = "$JdkDir\bin;$SdkDir\platform-tools;$SdkDir\cmdline-tools\latest\bin;$env:Path"

Set-Location (Join-Path $Root 'android')
Write-Host 'Building debug APK with Gradle (phone not required)...'
.\gradlew.bat assembleDebug --no-daemon

if (Test-Path $Apk) {
  Write-Host ''
  Write-Host "APK ready:"
  Write-Host "  $Apk"
  Write-Host ''
  Write-Host 'Phone connect hone par install:'
  Write-Host "  & `"$Adb`" install -r `"$Apk`""
} else {
  Write-Host ''
  Write-Host 'Build complete. APK path check karo:'
  Write-Host '  android\app\build\outputs\apk\debug\'
}
