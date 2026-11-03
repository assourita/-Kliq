# Copie la base PostgreSQL locale vers la base Render (écrase les données en ligne).
# Usage : .\scripts\push-db-to-render.ps1 [-RenderDatabaseUrl "postgresql://...render.com/blocktask"]
# Sans paramètre, l'URL est lue dans backend/.env (RENDER_DATABASE_URL=...).
# L'URL à utiliser est l'« External Database URL » de la base, onglet Info sur Render.
param(
  [string]$RenderDatabaseUrl = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root 'backend\.env'

$vars = @{}
Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*)$' } | ForEach-Object {
  $vars[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
}
if (-not $RenderDatabaseUrl) { $RenderDatabaseUrl = $vars['RENDER_DATABASE_URL'] }
if (-not $RenderDatabaseUrl) { throw 'URL Render manquante : ajoutez RENDER_DATABASE_URL=... dans backend/.env' }
if ($RenderDatabaseUrl -notmatch '\.render\.com') {
  throw "Ce n'est pas l'« External Database URL » (elle doit contenir .render.com, ex. ...frankfurt-postgres.render.com/...)."
}
$dbName = $vars['DB_NAME']; $dbUser = $vars['DB_USER']
$dbHost = if ($vars['DB_HOST']) { $vars['DB_HOST'] } else { 'localhost' }
$dbPort = if ($vars['DB_PORT']) { $vars['DB_PORT'] } else { '5432' }

$pgBin = 'C:\Program Files\PostgreSQL\17\bin'
$dumpFile = Join-Path $env:TEMP "blocktask_render_$(Get-Date -Format yyyyMMddHHmmss).dump"

try {
  $env:PGPASSWORD = $vars['DB_PASSWORD']
  Write-Host "1/2 Export de la base locale « $dbName »..." -ForegroundColor Cyan
  & "$pgBin\pg_dump.exe" -h $dbHost -p $dbPort -U $dbUser -d $dbName -Fc --no-owner --no-acl -f $dumpFile
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump a échoué' }
  Remove-Item Env:PGPASSWORD

  Write-Host '2/2 Import dans la base Render (remplace les tables existantes)...' -ForegroundColor Cyan
  $url = if ($RenderDatabaseUrl -match 'sslmode=') { $RenderDatabaseUrl } elseif ($RenderDatabaseUrl -match '\?') { "${RenderDatabaseUrl}&sslmode=require" } else { "${RenderDatabaseUrl}?sslmode=require" }
  & "$pgBin\pg_restore.exe" --clean --if-exists --no-owner --no-acl -d $url $dumpFile
  if ($LASTEXITCODE -ne 0) { Write-Warning "pg_restore a signalé des avertissements (souvent sans gravité) : vérifiez le site." }

  Write-Host 'Terminé. Redémarrez le service blocktask-backend sur Render (Manual Deploy → Restart).' -ForegroundColor Green
}
finally {
  Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  Remove-Item $dumpFile -ErrorAction SilentlyContinue
}
