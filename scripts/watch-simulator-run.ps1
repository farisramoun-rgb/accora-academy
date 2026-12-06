# Watches scripts/generate-simulators.log and exits (triggering a notification) when the
# simulator loop finishes, dies, or hits the daily quota after doing real work.
# Quota hits with no progress (the expected all-day cooldown cycles) are ignored, so the
# user is not spammed every 30 minutes.
$ErrorActionPreference = "SilentlyContinue"
$log = Join-Path $PSScriptRoot "generate-simulators.log"
$lastLength = 0
if (Test-Path $log) { $lastLength = (Get-Item $log).Length }
$progress = ""
$sawProgress = $false

while ($true) {
  Start-Sleep -Seconds 20

  if (Test-Path $log) {
    $content = Get-Content $log -Raw
    if ($content.Length -lt $lastLength) { $lastLength = 0 }   # log was rewritten
    if ($content.Length -gt $lastLength) {
      $new = $content.Substring($lastLength)
      $lastLength = $content.Length
      $m = [regex]::Matches($new, 'generated (\d+)/(\d+)')
      if ($m.Count -gt 0) {
        $progress = "$($m[$m.Count - 1].Value)"
        $sawProgress = $true
      }
      if ($new -match 'Every concept has a valid simulator spec') {
        "ALERT: FINISHED - $progress"
        exit 0
      }
      if ($new -match 'account quota exhausted' -and $sawProgress) {
        "ALERT: QUOTA HIT AFTER PROGRESS - $progress"
        exit 0
      }
    }
  }

  $proc = Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -match 'generate-simulators' }
  if (-not $proc) {
    "ALERT: LOOP PROCESS EXITED - $progress"
    exit 0
  }
}
