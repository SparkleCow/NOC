# Consola NOC con Docker — llevarla al servidor

La app entera (API + pantallas) corre en **un contenedor** `noc-app` junto a otro de **PostgreSQL**. Se abre en `http://IP-DEL-SERVIDOR:8000`.

Servidor previsto: **Ubuntu Server 24.04 LTS** (`instalar.sh`). También hay `instalar.ps1` por si algún día va en Windows con Docker Desktop.

## Qué viaja y qué no

| Qué | Dónde vive | ¿Se pierde? |
|---|---|---|
| Programa (imagen `noc-app`) | `noc-imagenes.tar` | No: se carga con `docker load`. |
| Base de datos | Volumen de Docker `noc-consola_noc_pgdata` | **No** al reiniciar, apagar ni actualizar. **Sí** con `docker compose down -v`, `docker volume rm` o al reinstalar el sistema. Un volumen no se copia entre equipos: por eso viaja como `backup/noc.dump` y se restaura. |
| `fernet.key` y `session.key` | carpeta `data/` | Si se pierde `fernet.key`, **las contraseñas del Vault no se pueden recuperar**. Respaldar. |
| PDFs de parafiscales | carpeta `uploads/` | Son archivos normales de la carpeta. |
| Variables (contraseñas, operador) | `.env` | — |

## 1. Instalar Ubuntu Server en el servidor (una vez)

1. Conectar la USB booteable y arrancar desde ella (F12, F11, F8 o Esc según la marca → elegir la USB **UEFI**). Si no aparece, en la BIOS activar el arranque UEFI y desactivar Secure Boot solo si se niega a arrancar.
2. Idioma: English o Español; teclado: **Spanish (Latin American)**.
3. Tipo: **Ubuntu Server** (no "minimized").
4. Red: dejar DHCP por ahora. Anotar la IP que muestra. Mejor aún: reservar esa IP en el router para que no cambie, o ponerla manual (Edit IPv4 → Manual).
5. Disco: "Use an entire disk" (borra el disco del servidor).
6. Usuario: nombre del servidor (ej. `noc-server`), usuario y contraseña de administrador. **Guardarlos**.
7. Marcar **Install OpenSSH server** (para manejarlo y copiar archivos desde otro PC).
8. En "Featured server snaps" **NO marcar docker** (la versión snap no monta bien las carpetas; `instalar.sh` instala la correcta).
9. Terminar, quitar la USB y reiniciar.

## 2. En el PC de desarrollo: armar el paquete

```powershell
cd C:\Users\Panamproject\Documents\NOC
powershell -ExecutionPolicy Bypass -File despliegue\exportar.ps1
```

Queda `despliegue\paquete\` (unos 200–300 MB). **Contiene secretos y datos personales**: nunca por correo/WhatsApp ni a git.

Importante: desde que se arma el paquete, lo que se escriba en la app del PC de desarrollo **no** viaja. Armarlo justo antes de pasarse y luego trabajar solo en el servidor.

## 3. Copiar el paquete al servidor

Por la red, desde PowerShell en el PC de desarrollo (Windows 10/11 ya trae `scp`):

```powershell
scp -r C:\Users\Panamproject\Documents\NOC\despliegue\paquete USUARIO@IP-DEL-SERVIDOR:~/
```

(O en una USB: en el servidor `lsblk` para ver la USB, `sudo mount /dev/sdX1 /mnt` y `cp -r /mnt/paquete ~/`.)

## 4. En el servidor: instalar la app

Entrar por SSH (`ssh USUARIO@IP-DEL-SERVIDOR`) o en la pantalla del servidor:

```bash
sudo mv ~/paquete /opt/noc
cd /opt/noc
sudo bash instalar.sh
```

El script instala Docker (desde los repositorios de Ubuntu, necesita internet), carga las imágenes, restaura la base y enciende todo. Al final muestra la dirección: `http://192.168.x.x:8000`. Se entra con el mismo usuario y contraseña de siempre.

Docker y la app arrancan solos cada vez que se enciende el servidor.

## Uso diario (en el servidor, desde `/opt/noc`)

```bash
sudo docker compose ps          # estado
sudo docker compose logs -f app # ver errores (Ctrl+C para salir)
sudo docker compose restart app # reiniciar la app
sudo docker compose down        # apagar (los datos se quedan)
sudo docker compose up -d       # encender
```

**Nunca** `docker compose down -v` (borra la base de datos).

## Respaldo de la base (recomendado, p. ej. semanal)

```bash
cd /opt/noc
sudo docker compose exec -T db pg_dump -U noc -d noc_vault -Fc -f /backup/noc-$(date +%F).dump
```

Queda en `/opt/noc/backup/`. Copiar esa carpeta, más `data/` y `uploads/`, fuera del servidor, por ejemplo desde el PC:
`scp -r USUARIO@IP-DEL-SERVIDOR:/opt/noc/backup .` (si da permiso denegado: `sudo chmod -R a+r /opt/noc/backup`).

## Actualizar la app (cambios de código nuevos)

En el PC de desarrollo:

```powershell
powershell -ExecutionPolicy Bypass -File despliegue\exportar.ps1 -SoloApp
scp C:\Users\Panamproject\Documents\NOC\despliegue\actualizacion\noc-imagenes.tar USUARIO@IP-DEL-SERVIDOR:~/
```

En el servidor:

```bash
sudo mv ~/noc-imagenes.tar /opt/noc/
cd /opt/noc && sudo bash instalar.sh
```

Como la base ya tiene datos, **no** restaura nada: solo cambia el programa. No copiar `.env` ni `backup` de un paquete nuevo (la clave de PostgreSQL de `.env` debe seguir siendo la misma con la que se creó la base).
