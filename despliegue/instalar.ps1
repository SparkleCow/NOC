# Instala o actualiza la Consola NOC en este PC con Docker.
# Ejecutar DENTRO de la carpeta "paquete" (la que trae noc-imagenes.tar y docker-compose.yml):
#   powershell -ExecutionPolicy Bypass -File .\instalar.ps1
#
# - Carga las imagenes desde noc-imagenes.tar (no necesita internet).
# - Primera vez: restaura backup\noc.dump en la base de datos vacia.
# - Si la base ya tiene datos NO la toca (sirve para actualizar la app sin perder nada).

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Paso($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Revisar($que) { if ($LASTEXITCODE -ne 0) { throw "Fallo: $que (codigo $LASTEXITCODE)" } }

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker no esta corriendo. Abre Docker Desktop, espera a que diga "Engine running" y vuelve a intentar.' }
if (-not (Test-Path .env)) { throw 'Falta el archivo .env en esta carpeta (lo genera exportar.ps1).' }
foreach ($c in 'data', 'uploads', 'backup') { if (-not (Test-Path $c)) { New-Item -ItemType Directory $c | Out-Null } }

if (Test-Path noc-imagenes.tar) {
  Paso 'Cargando imagenes de Docker (1-3 min)'
  docker load -i noc-imagenes.tar; Revisar 'docker load'
}

Paso 'Encendiendo PostgreSQL'
docker compose up -d --wait db; Revisar 'arrancar db'

$tablas = (docker compose exec -T db psql -U noc -d noc_vault -tAc "select count(*) from information_schema.tables where table_schema='public'").Trim()
Revisar 'consultar la base'
if ($tablas -eq '0' -and (Test-Path backup\noc.dump)) {
  Paso 'Base vacia: restaurando backup\noc.dump'
  docker compose exec -T db pg_restore -U noc -d noc_vault --no-owner --no-privileges /backup/noc.dump; Revisar 'pg_restore'
} elseif ($tablas -ne '0') {
  Write-Host "La base ya tiene datos ($tablas tablas): no se restaura nada." -ForegroundColor Yellow
}

Paso 'Encendiendo la app'
docker compose up -d --wait app; Revisar 'arrancar app'

$puerto = (Get-Content .env | Where-Object { $_ -match '^\s*NOC_PUERTO\s*=' } | Select-Object -First 1) -replace '^\s*NOC_PUERTO\s*=\s*', ''
if (-not $puerto) { $puerto = '8000' }

# Firewall: permite que otros PCs de la red entren (requiere ejecutar como administrador)
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($admin) {
  if (-not (Get-NetFirewallRule -DisplayName "NOC $puerto" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName "NOC $puerto" -Direction Inbound -Protocol TCP -LocalPort $puerto -Action Allow -Profile Private, Domain | Out-Null
    Write-Host "Regla de firewall 'NOC $puerto' creada."
  }
} else {
  Write-Host "Aviso: sin permisos de administrador no se abrio el puerto $puerto en el firewall. Si otros PCs no entran, ejecuta este script como administrador." -ForegroundColor Yellow
}

Paso 'Listo'
Write-Host "En este PC:     http://localhost:$puerto"
Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)' } |
  ForEach-Object { Write-Host "Desde la red:   http://$($_.IPAddress):$puerto" }
