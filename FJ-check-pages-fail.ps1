$url = "https://api.github.com/repos/faissalness/faissalness.github.io/actions/runs?head_sha=041b1c3255659ddedd843b5e21007888e1693570&per_page=1"
$j = Invoke-WebRequest -Uri $url -UseBasicParsing | ConvertFrom-Json
$run = $j.workflow_runs[0]
Write-Host "run $($run.id) conclusion: $($run.conclusion) created $($run.created_at)"
$jr = Invoke-WebRequest -Uri $run.jobs_url -UseBasicParsing | ConvertFrom-Json
foreach ($job in $jr.jobs) {
  Write-Host "--- job: $($job.name) -> $($job.conclusion)"
  foreach ($step in $job.steps) {
    if ($step.conclusion -ne "success" -and $step.conclusion -ne "skipped") {
      Write-Host "FAILED STEP: $($step.name) (conclusion: $($step.conclusion))"
      if ($step.log_url) {
        try { $log = Invoke-WebRequest -Uri $step.log_url -UseBasicParsing; $lines = $log.Content -split "`r?`n"; $idx = $lines | Select-String -SimpleMatch "error" -AllMatches | ForEach-Object { $_.LineNumber }; if ($idx) { $start = ($idx[0] - 5); if ($start -lt 0) { $start = 0 }; Write-Host ($lines[$start..([Math]::Min($lines.Length - 1, $idx[0] + 12))] -join "`n") | Select-Object -First 40 } }
        catch { Write-Host "(no log access)" }
      }
    }
  }
}
