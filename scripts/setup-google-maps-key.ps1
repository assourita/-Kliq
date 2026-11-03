# Enregistre la même clé Google Maps dans backend, mobile et frontend (dev local).
# Usage: .\scripts\setup-google-maps-key.ps1 -Key "AIza..."
param(
  [Parameter(Mandatory = $true)]
  [string]$Key
)

$Key = $Key.Trim()
if ($Key.Length -lt 20) {
  Write-Error "Clé trop courte — copiez la clé complète depuis Google Cloud (AIza...)."
  exit 1
}

$root = Split-Path $PSScriptRoot -Parent

function Set-EnvLine($file, $name, $value) {
  if (-not (Test-Path $file)) {
    Write-Warning "Fichier absent: $file"
    return
  }
  $content = Get-Content $file -Raw
  $line = "${name}=$value"
  if ($content -match "(?m)^${name}=.*$") {
    $content = $content -replace "(?m)^${name}=.*$", $line
  } else {
    $content = $content.TrimEnd() + "`n$line`n"
  }
  Set-Content -Path $file -Value $content -NoNewline
  Write-Host "OK $name -> $file"
}

$backendEnv = Join-Path $root "backend\.env"
$mobileEnv = Join-Path $root "mobile\.env"
$frontEnv = Join-Path $root "frontend\src\environments\environment.ts"

Set-EnvLine $backendEnv "GOOGLE_MAPS_API_KEY" $Key
Set-EnvLine $mobileEnv "EXPO_PUBLIC_GOOGLE_MAPS_API_KEY" $Key

if (Test-Path $frontEnv) {
  $ts = Get-Content $frontEnv -Raw
  if ($ts -match "googleMapsApiKey:\s*'[^']*'") {
    $ts = $ts -replace "googleMapsApiKey:\s*'[^']*'", "googleMapsApiKey: '$Key'"
    Set-Content -Path $frontEnv -Value $ts -NoNewline
    Write-Host "OK googleMapsApiKey -> $frontEnv"
  } else {
    Write-Warning "googleMapsApiKey introuvable dans environment.ts — éditez à la main."
  }
}

Write-Host ""
Write-Host "Redémarrez: backend (runserver/daphne), ng serve, expo start." -ForegroundColor Green
