foreach ($wf in @("deploy-pages", "emulator-tests")) {
  Write-Host "=== $wf latest runs ==="
  $url = "https://api.github.com/repos/faissalness/faissalness.github.io/actions/workflows/$wf.yml/runs?per_page=3"
  $j = Invoke-WebRequest -Uri $url -UseBasicParsing | ConvertFrom-Json
  foreach ($run in $j.workflow_runs | Select-Object -First 3) {
    Write-Host "run $($run.id) head_sha $($run.head_sha.Substring(0,7)) status=$($run.status) conclusion=$($run.conclusion) created=$($run.created_at)"
    if ($wf -eq "deploy-pages" -and $run.conclusion -eq "failure") {
      $jr = Invoke-WebRequest -Uri $run.jobs_url -UseBasicParsing | ConvertFrom-Json
      foreach ($job in $jr.jobs) {
        Write-Host "  job: $($job.name) -> $($job.conclusion)"
        foreach ($step in $job.steps) {
          if ($step.conclusion -ne "success" -and $step.conclusion -ne "skipped") {
            Write-Host "    failed/aborted step: $($step.name) (conclusion: '$($step.conclusion)')"
          }
        }
      }
    }
  }
}
