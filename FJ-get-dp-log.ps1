$runId = "44821138774"
$url = "https://api.github.com/repos/faissalness/faissalness.github.io/actions/runs/$runId/jobs"
$jr = Invoke-WebRequest -Uri $url -UseBasicParsing | ConvertFrom-Json
foreach ($job in $jr.jobs) {
  foreach ($step in $job.steps) {
    if ($step.name -eq "Deploy Pages") {
      Write-Host "step log url: $($step.log_url)"
      try {
        $log = Invoke-WebRequest -Uri $step.log_url -UseBasicParsing
        $lines = $log.Content -split "`r?`n"
        $idx = [Math]::Max(0, [int](($lines | Select-String -SimpleMatch "error" | Select-Object -First 1).LineNumber - 10))
        Write-Host (($lines[$idx..[Math]::Min($lines.Length - 1, $idx + 30)] -join "`n") | Select-Object -First 40)
      } catch { Write-Host "(log fetch failed)" }
    }
  }
}
