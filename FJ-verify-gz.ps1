$base = "https://faissalness.github.io"
Write-Host "=== GROUND ZERO LIVE CHECK ==="
try {
  $r = Invoke-WebRequest -Uri "$base/ground-zero/" -UseBasicParsing -TimeoutSec 20
  Write-Host "HTTP $($r.StatusCode) /ground-zero/"
  $c = $r.Content
  Write-Host "contains 'Ground Zero 00': $($c -like '*Ground Zero 00*')"
  $gz = $c.IndexOf('id="gz-nav"')
  $meet = $c.IndexOf('href="/meet/"')
  Write-Host "gz-nav before Meet 01: $($gz -gt -1 -and $gz -lt $meet)"
} catch { Write-Host "FAILED: $($_.Exception.Message)" }
Write-Host ""
$json = Invoke-WebRequest -Uri "https://api.github.com/repos/faissalness/faissalness.github.io/actions/workflows/deploy-pages.yml/runs?per_page=2" -UseBasicParsing | ConvertFrom-Json
$json.workflow_runs | Select-Object -First 2 | Select-Object -Property head_sha, status, conclusion, created_at | Format-Table -AutoSize
