$url = "https://faissalness.github.io/"
Write-Host "=== LIVE / ==="
try {
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 25
  Write-Host "status: $($r.StatusCode)"
  $c = $r.Content
  Write-Host "has Ground Zero nav: $($c -like '*Ground Zero 00*')"
  Write-Host "has meet nav: $($c -like '*Meet 01*')"
  Write-Host "has ground-zero route: $($c -like '*ground-zero*')"
} catch { Write-Host "FAILED: $($_.Exception.Message)" }
