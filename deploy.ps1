# JIT ESPORTS: one-click deploy
#   website (site/)            -> GitHub -> Vercel (live in 1-2 min)
#   supabase/functions/<name>  -> Supabase (only the ones that changed; -All = all)
#   supabase/update-*.sql      -> opens the SQL Editor so you can Run them
param([switch]$All)
Set-Location -Path $PSScriptRoot
$ref = 'ttzcdffcujamvaaizmmk'

function Need($cmd, $hint) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { Write-Host "X '$cmd' nei. Install: $hint" -ForegroundColor Red; exit 1 }
}
Need git 'winget install --id Git.Git -e'
Need npx 'Node.js (nodejs.org)'

# secret files must never reach GitHub
$bad = @(git ls-files --others --cached --exclude-standard | Where-Object { $_ -match 'SECRET|vapid|(^|/)\.env|session\.json' })
if ($bad.Count) { Write-Host 'X Ei file gulo gopon, GitHub e jabe na. Folder theke soriye abar chalao:' -ForegroundColor Red; $bad; exit 1 }

Write-Host '== GitHub theke latest nichhi ==' -ForegroundColor Cyan
git pull --rebase --autostash
if ($LASTEXITCODE -ne 0) { Write-Host 'X git pull hoyni (upore error dekho).' -ForegroundColor Red; exit 1 }
$before = (git rev-parse HEAD).Trim()

git add -A
$staged = @(git diff --cached --name-only)
if ($staged.Count) {
  git commit -m ('update ' + (Get-Date -Format 'yyyy-MM-dd HH:mm')) | Out-Null
  Write-Host "== $($staged.Count) ta file GitHub e pathachhi ==" -ForegroundColor Cyan
  git push
  if ($LASTEXITCODE -ne 0) { Write-Host 'X git push hoyni. GitHub login check koro.' -ForegroundColor Red; exit 1 }
  Write-Host 'OK website: Vercel 1-2 minute e live korbe.' -ForegroundColor Green
} else { Write-Host 'Kono notun file nei.' -ForegroundColor Yellow }

$files = @(git diff --name-only $before HEAD)
foreach ($f in @('yt-ai', 'notify')) {
  if ($All -or ($files -match "^supabase/functions/$f/")) {
    Write-Host "== Supabase function '$f' deploy ==" -ForegroundColor Cyan
    npx -y supabase@latest functions deploy $f --remote=$ref --use-api --yes
    if ($LASTEXITCODE -ne 0) { Write-Host "X '$f' deploy hoyni. Prothombar ekbar chalao:  npx supabase login" -ForegroundColor Red }
    else { Write-Host "OK '$f' live." -ForegroundColor Green }
  }
}
$sql = @($files | Where-Object { $_ -match '^supabase/update-.*\.sql$' })
if ($sql.Count) {
  Write-Host '! Ei SQL file gulo Supabase SQL Editor e paste kore Run koro:' -ForegroundColor Yellow
  $sql
  Start-Process "https://supabase.com/dashboard/project/$ref/sql/new"
}
Write-Host 'Sesh.' -ForegroundColor Green
