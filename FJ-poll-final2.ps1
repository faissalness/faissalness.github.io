for ($i = 0; $i -lt 12; $i++) {
  $r = gh run view 44826106525 --repo faissalness/faissalness.github.io --json status,conclusion 2>&1 | ConvertFrom-Json
  if ($r.status -eq "completed") { Write-Host ("completed conclusion=" + $r.conclusion); break }
  Start-Sleep -Seconds 15
}
$r = gh run view 44826106525 --repo faissalness/faissalness.github.io --json status,conclusion,headSha 2>&1 | ConvertFrom-Json
Write-Host ("final: " + $r.status + " " + $r.conclusion + " sha=" + $r.headSha.Substring(0,7))
Write-Host ("---")
$gz = Invoke-WebRequest -Uri "https://faissalness.github.io/ground-zero.js" -UseBasicParsing -TimeoutSec 20
Write-Host ("LIVE ground-zero.js contains authStateReady: " + $gz.Content.Contains("auth.authStateReady()"))
Write-Host ("LIVE ground-zero.js contains INITIALIZING machine: " + $gz.Content.Contains("INITIALIZING"))
Write-Host ("LIVE ground-zero.js size: " + $gz.Content.Length)
