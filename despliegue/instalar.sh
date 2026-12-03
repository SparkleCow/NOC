#!/usr/bin/env bash
# Instala o actualiza la Consola NOC en un servidor Ubuntu con Docker.
# Ejecutar DENTRO de la carpeta del paquete (la que trae noc-imagenes.tar y docker-compose.yml):
#   sudo bash instalar.sh
#
# - Si falta Docker, lo instala desde los repositorios de Ubuntu (necesita internet).
# - Carga las imagenes desde noc-imagenes.tar (no las descarga).
# - Primera vez: restaura backup/noc.dump en la base de datos vacia.
# - Si la base ya tiene datos NO la toca (sirve para actualizar la app sin perder nada).
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

paso() { printf '\n\033[36m== %s\033[0m\n' "$1"; }
falla() { printf '\033[31mError: %s\033[0m\n' "$1" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || falla 'ejecuta con sudo:  sudo bash instalar.sh'
[ -f .env ] || falla 'falta el archivo .env en esta carpeta (lo genera exportar.ps1).'
[ -f docker-compose.yml ] || falla 'falta docker-compose.yml en esta carpeta.'

# Archivos copiados desde Windows: quitar finales de linea CRLF
sed -i 's/\r$//' .env docker-compose.yml
mkdir -p data uploads backup
chmod 700 data
chmod 600 .env

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  if snap list docker >/dev/null 2>&1; then
    falla 'Docker esta instalado como snap (no puede montar bien carpetas). Quitalo con "sudo snap remove docker" y vuelve a ejecutar.'
  fi
  paso 'Instalando Docker (apt: docker.io + docker-compose-v2)'
  apt-get update
  apt-get install -y docker.io docker-compose-v2
fi
systemctl enable --now docker >/dev/null 2>&1 || true   # arranca solo al encender el servidor
docker info >/dev/null 2>&1 || falla 'Docker no responde (systemctl status docker).'

if [ -f noc-imagenes.tar ]; then
  paso 'Cargando imagenes de Docker (1-3 min)'
  docker load -i noc-imagenes.tar
fi

paso 'Encendiendo PostgreSQL'
docker compose up -d --wait db

tablas=$(docker compose exec -T db psql -U noc -d noc_vault -tAc \
  "select count(*) from information_schema.tables where table_schema='public'" | tr -d '[:space:]')
if [ "$tablas" = "0" ] && [ -f backup/noc.dump ]; then
  paso 'Base vacia: restaurando backup/noc.dump'
  docker compose exec -T db pg_restore -U noc -d noc_vault --no-owner --no-privileges /backup/noc.dump
elif [ "$tablas" != "0" ]; then
  printf '\033[33mLa base ya tiene datos (%s tablas): no se restaura nada.\033[0m\n' "$tablas"
fi

paso 'Encendiendo la app'
docker compose up -d --wait app

puerto=$(grep -E '^\s*NOC_PUERTO\s*=' .env | head -n1 | sed -E 's/^\s*NOC_PUERTO\s*=\s*//')
puerto=${puerto:-8000}

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q 'Status: active'; then
  ufw allow "$puerto"/tcp >/dev/null && echo "ufw: puerto $puerto abierto."
fi

paso 'Listo'
echo "En el servidor:  http://localhost:$puerto"
for ip in $(hostname -I); do
  case "$ip" in 127.*|169.254.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|*:*) ;; *) echo "Desde la red:    http://$ip:$puerto" ;; esac
done
