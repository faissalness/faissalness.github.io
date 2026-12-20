$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$git = (Get-Command git.exe).Source
function RunFJGit {
    & $git -C $root @args
    if ($LASTEXITCODE -ne 0) { throw 'FJ Git operation failed.' }
}
function ReadFJValue([string]$name,[string]$label,[switch]$private) {
    $value = [Environment]::GetEnvironmentVariable($name)
    if (!$value) {
        if ($private) {
            $secure = Read-Host $label -AsSecureString
            $value = [System.Net.NetworkCredential]::new('', $secure).Password
        } else {
            $value = Read-Host $label
        }
    }
    if ([string]::IsNullOrWhiteSpace($value)) { throw "$label is required." }
    return $value.Trim()
}
$wrangler = (Get-Command wrangler.cmd -ErrorAction SilentlyContinue).Source
if (!$wrangler) { $wrangler = (Get-Command wrangler.exe).Source }
$node = (Get-Command node.exe).Source

$remote = RunFJGit remote get-url origin
if ($remote -notmatch '^(https://github\.com/|git@github\.com:)faissalness/faissalness\.github\.io(?:\.git)?$' -or
    (RunFJGit remote get-url --push origin) -ne $remote) { throw 'Wrong remote.' }
if ((RunFJGit branch --show-current) -ne 'main') { throw 'Expected main.' }
if (RunFJGit status --porcelain) { throw 'New local edits detected. No edits overwritten or published.' }
RunFJGit fetch origin '+refs/heads/main:refs/remotes/origin/main'
RunFJGit merge --ff-only origin/main
$base = RunFJGit rev-parse origin/main
if ((RunFJGit rev-parse HEAD) -ne $base) { throw 'Local main contains unrelated unpublished commits.' }
$release = [guid]::NewGuid().ToString('N')
$temp = Join-Path $env:TEMP "fj-annual-$release"
$endpoint = 'https://fj-vip09-stripe.jimyass.workers.dev'
New-Item -ItemType Directory -Path $temp | Out-Null
$env:FJ_REPO=$root
$env:FJ_RELEASE=$release
$env:FJ_ENDPOINT=$endpoint
$oldMetrics=$env:WRANGLER_SEND_METRICS
$env:WRANGLER_SEND_METRICS='false'
Push-Location $temp
try {
    @'
const fs=require('fs'),cp=require('child_process');
const pin=process.argv[2];
if(!/^[a-f0-9]{40}$/.test(pin))throw Error('Missing pinned deployment revision');
for(const f of ['billing.mjs','gate.mjs','service.mjs','prepare.mjs']){
 fs.writeFileSync(f,cp.execFileSync('git',['-C',process.env.FJ_REPO,'show',pin+':tools/vip09-stripe/'+f]));
}
'@ | & $node - $FJPin
    if ($LASTEXITCODE) { throw 'Failed to extract deployment files.' }
    & $wrangler whoami
    if ($LASTEXITCODE) { throw 'Cloudflare authentication required.' }
    $credentials = @{
        STRIPE = ReadFJValue 'STRIPE_SECRET_KEY' 'Full live Stripe secret or restricted key' -private
        PROMO = $FJPromo
        TEST_KEY = [guid]::NewGuid().ToString('N')
    }
    if (!$credentials.PROMO -or $credentials.STRIPE -cnotmatch '^(sk|rk)_live_[A-Za-z0-9_]{20,}$') { throw 'Enter the complete live key.' }
    $json = $credentials | ConvertTo-Json -Compress
    $json | & $node prepare.mjs
    if ($LASTEXITCODE) { throw 'Stripe preparation failed. VIP page unchanged.' }
    & $wrangler deploy --config wrangler.json --keep-vars
    if ($LASTEXITCODE) { throw 'Worker deployment failed.' }
    $json | & $wrangler secret bulk --config wrangler.json
    if ($LASTEXITCODE) { throw 'Cloudflare secret installation failed.' }
    $headers=@{Authorization='Bearer '+$credentials.TEST_KEY}
    $json=$null
    $credentials.Clear()
    $ready=$false
    for ($i=0;$i -lt 12;$i++) {
        try {
            $health=Invoke-RestMethod "$endpoint/health" -TimeoutSec 10
            if ($health.ready -and $health.release -eq $release) {
                $probe=Invoke-RestMethod "$endpoint/check" -Headers $headers -MaximumRedirection 0 -TimeoutSec 20
                if ($probe.ok) { $ready=$true;break }
            }
        } catch { Write-Host 'Waiting for Worker and gateway verification...' }
        Start-Sleep -Seconds 4
    }
    if (!$ready) { throw 'Worker could not verify the live annual plan. VIP page unchanged.' }
    if ((RunFJGit rev-parse HEAD) -ne $base -or (RunFJGit branch --show-current) -ne 'main' -or (RunFJGit status --porcelain)) { throw 'Repository changed during deployment.' }
    $vip='vip-09/index.html'
    RunFJGit branch "backup/vip09-$release" $base
    Copy-Item -LiteralPath (Join-Path $temp 'public.html') -Destination (Join-Path $root $vip)
    RunFJGit add -- $vip
    RunFJGit commit -m 'Connect VIP 09 to Stripe annual memberships' -- $vip
    $head=RunFJGit rev-parse HEAD
    RunFJGit push "--force-with-lease=refs/heads/main:$base" origin "${head}:refs/heads/main"
    $sent=(RunFJGit ls-remote origin refs/heads/main) -split '\s+'
    if ($sent[0] -ne $head) { throw 'Remote revision mismatch.' }
    $live=$false
    $url='https://faissalness.github.io/vip-09/'
    for ($i=0;$i -lt 40;$i++) {
        try {
            $page=Invoke-WebRequest "$url`?release=$release&i=$i" -UseBasicParsing -TimeoutSec 10
            if ($page.Content.Contains($release) -and $page.Content.Contains($endpoint)) { $live=$true;break }
        } catch {}
        Start-Sleep -Seconds 8
    }
    if (!$live) { throw 'GitHub updated. Live VIP page has not been verified.' }
    Write-Host 'VIP membership page and annual plan verified. No customer payments were taken by this installer.' -ForegroundColor Green
    Write-Host 'Live wallet and card eligibility depend on your merchant approvals.'
    Start-Process $url
} finally {
    $credentials=$null
    $headers=$null
    $json=$null
    Pop-Location
    $env:WRANGLER_SEND_METRICS=$oldMetrics
    $env:FJ_REPO=$null
    $env:FJ_ENDPOINT=$null
    $env:FJ_RELEASE=$null
    Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
