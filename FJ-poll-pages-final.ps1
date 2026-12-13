$target = "d4d2686"
$deadline = (Get-Date).AddSeconds(420)
do {
  $j = Invoke-WebRequest -Uri "https://api.github.com/repos/faissalness/faissalness.github.io/actions/workflows/deploy-pages.yml/runs?per_page=3" -UseBasicParsing | ConvertFrom-Json
  $run = $j.workflow_runs | Select-Object -First 1
  Write-Host "$($run.id) $($run.head_sha.Substring(0,7)) status=$($run.status) conclusion=$($run.conclusion)"
  if ($run.head_sha -like "$target*" -and $run.conclusion) { break }
  Start-Sleep -Seconds 30
} while ((Get-Date) -lt $deadline)
$r = Invoke-WebRequest -Uri "https://faissalness.github.io/ground-zero.js" -UseBasicParsing -TimeoutSec 20
Write-Host "LIVE ground-zero.js has auth race fix: $($r.Content -like '*attempt = 0; attempt < 20*')"
