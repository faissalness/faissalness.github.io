$runId = "44821504731"
try {
  $url = "https://api.github.com/repos/faissalness/faissalness.github.io/actions/runs/$runId/logs"
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30
  Write-Host "status: $($r.StatusCode) length: $($r.Content.Length)"
  $lines = $r.Content -split "`r?`n"
  $idx = $lines | Select-String -SimpleMatch "Deploy Pages" -AllMatches | Select-Object -First 1
  Write-Host ($lines[0..80] -join "`n") | Select-Object -First 90
  $errIdx = $lines | Select-String -SimpleMatch "error" -AllMatches | Select-Object -First 5
  $errIdx | ForEach-Object { Write-Host "ERR: $($_.Line)" }
} catch { Write-Host "log fetch failed: $($_.Exception.Message)" }
