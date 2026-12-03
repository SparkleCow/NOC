# Arma el paquete para llevar la Consola NOC a otro PC.
# Ejecutar en ESTE PC (el de desarrollo), desde la raiz del repo:
#   powershell -ExecutionPolicy Bypass -File despliegue\exportar.ps1
#
# Crea despliegue\paquete\ con:
#   noc-imagenes.tar   imagenes de Docker (app + PostgreSQL), no necesita internet en el otro PC
#   backup\noc.dump    copia de la base de datos actual (contenedor noc_postgres)
#   data\              fernet.key y session.key (SIN fernet.key el Vault no se puede descifrar)
#   uploads\           PDFs de parafiscales
#   .env               variables (copiadas de backend\.env + clave de PostgreSQL nueva)
#   docker-compose.yml, instalar.sh (Ubuntu), instalar.ps1 (Windows), LEEME.md
#
# OJO: la carpeta paquete contiene secretos y datos personales. Llevarla en USB o carpeta
# compartida privada, nunca por correo/chat ni a git. Borrarla del USB al terminar.

#
# Para ACTUALIZAR la app en un PC donde ya esta instalada (sin tocar sus datos ni su .env):
#   powershell -ExecutionPolicy Bypass -File despliegue\exportar.ps1 -SoloApp
# Crea despliegue\actualizacion\noc-imagenes.tar: copiarlo sobre el del otro PC y ejecutar alli instalar.ps1.

param([switch]$SoloApp)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$dep = $PSScriptRoot
$paq = Join-Path $dep 'paquete'

if ($SoloApp) {
  $act = Join-Path $dep 'actualizacion'
  New-Item -ItemType Directory -Force $act | Out-Null
  docker build -t noc-app:latest $raiz
  if ($LASTEXITCODE -ne 0) { throw 'Fallo docker build' }
  docker save -o (Join-Path $act 'noc-imagenes.tar') noc-app:latest
  if ($LASTEXITCODE -ne 0) { throw 'Fallo docker save' }
  Write-Host "`nListo: $act\noc-imagenes.tar. En el otro PC: reemplaza noc-imagenes.tar en su carpeta y ejecuta instalar.ps1 (no copies .env ni backup)." -ForegroundColor Cyan
  exit 0
}

function Paso($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Revisar($que) { if ($LASTEXITCODE -ne 0) { throw "Fallo: $que (codigo $LASTEXITCODE)" } }

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker no esta corriendo. Abre Docker Desktop y vuelve a intentar.' }

if (Test-Path $paq) {
  $r = Read-Host "Ya existe $paq. Se reemplaza. Continuar? (s/n)"
  if ($r -ne 's') { exit 1 }
  Remove-Item -Recurse -Force $paq
}
New-Item -ItemType Directory -Force (Join-Path $paq 'backup') | Out-Null

Paso 'Construyendo la imagen noc-app:latest (tarda unos minutos la primera vez)'
docker build -t noc-app:latest $raiz; Revisar 'docker build'

Paso 'Copiando la base de datos (pg_dump)'
docker exec noc_postgres pg_dump -U noc -d noc_vault -Fc -f /tmp/noc.dump; Revisar 'pg_dump'
docker cp noc_postgres:/tmp/noc.dump (Join-Path $paq 'backup\noc.dump'); Revisar 'docker cp'
docker exec noc_postgres rm -f /tmp/noc.dump | Out-Null

Paso 'Guardando imagenes en noc-imagenes.tar'
docker image inspect postgres:16-alpine *> $null
if ($LASTEXITCODE -ne 0) { docker pull postgres:16-alpine; Revisar 'docker pull' }
docker save -o (Join-Path $paq 'noc-imagenes.tar') noc-app:latest postgres:16-alpine; Revisar 'docker save'

Paso 'Copiando claves (data) y PDFs (uploads)'
foreach ($c in 'data', 'uploads') {
  $origen = Join-Path $raiz "backend\$c"
  $destino = Join-Path $paq $c
  if (Test-Path $origen) { Copy-Item -Recurse $origen $destino } else { New-Item -ItemType Directory $destino | Out-Null }
}
# noc.db es de una version vieja con SQLite: no hace falta
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $paq 'data\noc.db')

Paso 'Generando .env'
$envOrigen = Join-Path $raiz 'backend\.env'
$lineas = @()
if (Test-Path $envOrigen) {
  # La conexion a la BD y CORS los define docker-compose: se quitan las del entorno de desarrollo
  $lineas = Get-Content $envOrigen | Where-Object { $_ -notmatch '^\s*(NOC_DATABASE_URL|NOC_CORS_ORIGINS|POSTGRES_PASSWORD|NOC_PUERTO)\s*=' }
} else {
  Write-Host 'No hay backend\.env: se usa la plantilla. Completa NOC_MASTER_PASSWORD y el operador en paquete\.env' -ForegroundColor Yellow
  $lineas = Get-Content (Join-Path $dep '.env.example') | Where-Object { $_ -notmatch '^\s*(POSTGRES_PASSWORD|NOC_PUERTO)\s*=' }
}
$chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32; $rng.GetBytes($bytes)
$clavePg = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
$lineas += ''
$lineas += '# --- Despliegue con Docker ---'
$lineas += "POSTGRES_PASSWORD=$clavePg"
$lineas += 'NOC_PUERTO=8000'
# UTF-8 sin BOM y finales de linea LF: el servidor es Linux
[System.IO.File]::WriteAllText((Join-Path $paq '.env'), (($lineas -join "`n") + "`n"))

Copy-Item (Join-Path $dep 'docker-compose.yml'), (Join-Path $dep 'instalar.sh'), (Join-Path $dep 'instalar.ps1'), (Join-Path $dep 'LEEME.md') $paq

$mb = [math]::Round(((Get-ChildItem -Recurse $paq | Measure-Object Length -Sum).Sum) / 1MB)
Paso "Listo: $paq ($mb MB)"
Write-Host 'Copia la carpeta "paquete" completa al otro PC y ejecuta alli instalar.ps1 (ver LEEME.md).'
