$base = "https://faissalness.github.io"
Write-Host "=== GROUND ZERO LIVE CHECK ==="
for ($i = 0; $i -lt 8; $i++) {
  try {
    $r = Invoke-WebRequest -Uri "$base/ground-zero/" -UseBasicParsing -TimeoutSec 15
    $c = $r.Content
    $gz = $c.IndexOf('id="gz-nav"')
    Write-Host "HTTP $($r.StatusCode) Ground Zero: $($c -like '*Ground Zero 00*') (nav check next)"; break
  } catch { Write-Host "attempt $i failed; waiting..."; Start-Sleep -Seconds 10 }
}
Write-Host ""
$r = Invoke-WebRequest -Uri "$base/" -UseBasicParsing -TimeoutSec 20
$c = $r.Content
$gz = $c.IndexOf('id="gz-nav"')
$meet = $c.IndexOf('href="/meet/"')
Write-Host "main site / HTTP $($r.StatusCode) — Ground Zero 00 present: $($gz -gt -1); gz-nav before Meet 01: $($gz -gt -1 -and $gz -lt $meet)"
$json = Invoke-WebRequest -Uri "https://api.github.com/repos/faissalness/faissalness.github.io/actions/workflows/deploy-pages.yml/runs?per_page=1" -UseBasicParsing | ConvertFrom-Json
$json.workflow_runs | Select-Object -First 1 | Select-Object -Property head_sha, status, conclusion, created_at | Format-Table -AutoSize
