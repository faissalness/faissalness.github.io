$base = "https://faissalness.github.io"
Write-Host "=== FINAL VERIFICATION ==="
$gz = Invoke-WebRequest -Uri "$base/ground-zero.js" -UseBasicParsing -TimeoutSec 20
Write-Host "LIVE ground-zero.js has auth-restore fix: $($gz.Content -like '*attempt = 0; attempt < 20*')"
$gzLen = $gz.Content.Length
Write-Host "LIVE ground-zero.js size: $gzLen bytes"
$r = Invoke-WebRequest -Uri "$base/ground-zero/" -UseBasicParsing -TimeoutSec 20
Write-Host "GET /ground-zero/ -> $($r.StatusCode); contains Ground Zero 00: $($r.Content -like '*Ground Zero 00*')"
$r2 = Invoke-WebRequest -Uri "$base/" -UseBasicParsing -TimeoutSec 20
$c = $r2.Content
$idx = $c.IndexOf('id="gz-nav"'); $meet = $c.IndexOf('href="/meet/"')
Write-Host "GET / -> $($r2.StatusCode); Ground Zero 00 present: $($c -like '*Ground Zero 00*'); gz-nav before Meet 01: $($idx -gt -1 -and $idx -lt $meet)"
