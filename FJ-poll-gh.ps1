for ($i = 0; $i -lt 18; $i++) {
  $r = gh run view 44822547489 --repo faissalness/faissalness.github.io --json status,conclusion 2>&1 | ConvertFrom-Json
  Write-Host ("poll " + $i + ": status=" + $r.status + " conclusion=" + $r.conclusion)
  if ($r.status -eq "completed") { break }
  Start-Sleep -Seconds 20
}
