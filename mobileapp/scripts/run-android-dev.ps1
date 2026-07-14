# Build debug dev-client APK and install on USB-connected phone (Expo + Gradle).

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
$env:Path = "$JdkDir\bin;$SdkDir\platform-tools;$SdkDir\cmdline-tools\latest\bin;$env:Path"

function Get-AdbDevices {
  & $Adb devices | Select-String 'device$' | Where-Object { $_ -notmatch 'List of devices' }
}

Write-Host 'Checking USB device...'
& $Adb devices
$devices = Get-AdbDevices

if (-not $devices -and $env:ANDROID_ADB_CONNECT) {
  Write-Host ''
  Write-Host "USB nahi mila. Wireless connect try kar rahe hain: $env:ANDROID_ADB_CONNECT"
  & $Adb connect $env:ANDROID_ADB_CONNECT | Out-Host
  Start-Sleep -Seconds 2
  $devices = Get-AdbDevices
}

if (-not $devices -and $env:ANDROID_ADB_PAIR) {
  $pairParts = $env:ANDROID_ADB_PAIR.Split(':')
  if ($pairParts.Count -ge 3) {
    Write-Host ''
    Write-Host "Pairing wireless device at $($pairParts[0]):$($pairParts[1]) ..."
    & $Adb pair "$($pairParts[0]):$($pairParts[1])" $pairParts[2] | Out-Host
    if ($env:ANDROID_ADB_CONNECT) {
      & $Adb connect $env:ANDROID_ADB_CONNECT | Out-Host
      Start-Sleep -Seconds 2
      $devices = Get-AdbDevices
    }
  }
}

if (-not $devices) {
  Write-Host ''
  Write-Host 'Phone detect nahi hua. Ye steps try karo:'
  Write-Host ''
  Write-Host 'USB:'
  Write-Host '  1. Data cable lagao (charging-only mat)'
  Write-Host '  2. Developer options -> USB debugging ON'
  Write-Host '  3. Phone unlock rakho, popup par Allow dabao'
  Write-Host '  4. PTP mode theek hai, MTP zaroori nahi'
  Write-Host '  5. Developer options -> Revoke USB debugging -> cable dubara lagao'
  Write-Host ''
  Write-Host 'Wireless (Android 11+, same WiFi):'
  Write-Host '  Phone: Developer options -> Wireless debugging -> Pair with pairing code'
  Write-Host '  PC par ye env set karke dubara npm run android chalao:'
  Write-Host '    $env:ANDROID_ADB_PAIR="192.168.1.X:PAIR_PORT:PAIR_CODE"'
  Write-Host '    $env:ANDROID_ADB_CONNECT="192.168.1.X:CONNECT_PORT"'
  Write-Host ''
  Write-Host 'Bina phone ke sirf APK build:'
  Write-Host '  npm run android:apk'
  exit 1
}

Set-Location $Root
Write-Host ''
Write-Host 'Building debug dev-client and installing on phone...'
npx expo run:android --device
