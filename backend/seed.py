"""Datos de prueba (credenciales, turnos, informe): python seed.py  — idempotente."""
from datetime import date, timedelta
from pathlib import Path

from crypto_utils import encrypt_password
from database import Base, SessionLocal, engine
from informes_service import construir_contenido
from models import Credential, Imagen, Informe, Parafiscal, SupportCase, Tecnico, Turno, TurnoItem, WikiArticle
from schemas_coomeva import CoomevaDatos
from turnos import ORDEN_SECCION, items_heredados
from parafiscales_router import UPLOAD_DIR
from pdf_demo import pdf_demo
from wiki import slugify

Base.metadata.create_all(bind=engine)

CREDS = [
    ("Belcorp", "Aruba Central", "noc.belcorp@panamproject.com", "Belc0rp#Aruba2026", "Tenant principal Aruba Central"),
    ("ClearPass", "Policy Manager", "admin.clearpass", "Cl3arP@ss#PM2026", "Cluster ClearPass Policy Manager"),
    ("Belcorp Colombia", "Switch Aruba CX 6200 Bogotá", "admin.belcol", "B3lcol#Sw2026", "Switch de acceso sede Bogotá · 10.20.1.11"),
    ("Belcorp Colombia", "AP Aruba 515 Bogotá", "noc.belcol.ap", "B3lcol#Ap2026", "Gestión de APs sede Bogotá · 10.20.1.40"),
    ("Belcorp Perú", "Consola de administración", "admin.belpe", "B3lpe#Adm2026", "Consola de administración Lima · 10.30.1.5"),
    ("Belcorp Perú", "Sensores de monitoreo", "noc.belpe.sensor", "B3lpe#Sens2026", "Gateway de sensores sede Lima · 10.30.1.60"),
    ("Belcorp USA", "Firewall de borde", "admin.belusa", "B3lusa#Edge2026", "FortiGate de borde Miami · 172.16.40.1"),
    ("Belcorp USA", "Router de borde", "noc.belusa.rtr", "B3lusa#Rtr2026", "Router de salida a Internet · 172.16.40.2"),
    ("Mineros", "Switch de mina", "admin.mineros", "M1neros#Sw2026", "Switch de distribución en mina · 10.50.10.2"),
    ("Mineros", "Enlace de mina", "noc.mineros.lnk", "M1neros#Lnk2026", "Radioenlace planta-mina · 10.50.10.20"),
    ("Colpatria", "Consola de monitoreo", "noc.colpatria", "C0lpatria#Mon2026", "Consola de monitoreo del cliente"),
    ("Panamproject", "Aruba CX 6100 (192.168.100.10)", "admin", "Pan@m#CX6100-26", "Switch interno oficina · 192.168.100.10"),
    ("Panamproject", "Servidor NOC", "svc.noc", "Pan@m#Srv2026", "Servidor interno del NOC · 192.168.100.20"),
    ("Coomeva", "Gateway sede", "admin.coomeva", "C00meva#Gw2026", "Gateway de la sede · 10.60.0.1"),
    ("Coomeva", "IP de gestión", "noc.coomeva", "C00meva#Mgmt2026", "IP de gestión de la sede · 10.60.0.2"),
]


def crear_turno(db, fecha, tipo, operador, novedades, completar=(), nuevos=()):
    """Crea un turno heredando del anterior, igual que hace la API."""
    _, heredados = items_heredados(db, fecha, tipo)
    items = [("novedad", emp, txt, False, False) for emp, txt in novedades]
    for h in heredados:
        items.append((h.seccion, h.empresa, h.texto, h.texto in completar, True))
    for seccion, emp, txt in nuevos:
        items.append((seccion, emp, txt, False, False))
    items.sort(key=lambda x: ORDEN_SECCION.index(x[0]))
    turno = Turno(fecha=fecha, tipo=tipo, operador=operador)
    for n, (sec, emp, txt, comp, her) in enumerate(items):
        turno.items.append(TurnoItem(seccion=sec, empresa=emp, texto=txt, completado=comp, heredado=her, orden=n))
    db.add(turno)
    db.commit()


db = SessionLocal()
try:
    for empresa, servicio, usuario, pwd, notas in CREDS:
        if not db.query(Credential).filter_by(empresa=empresa, servicio=servicio).first():
            db.add(Credential(empresa=empresa, servicio=servicio, usuario=usuario,
                              password_enc=encrypt_password(pwd), notas=notas))
    db.commit()

    if db.query(Turno).count() == 0:
        hoy = date.today()
        d2, d1 = hoy - timedelta(days=2), hoy - timedelta(days=1)

        crear_turno(db, d2, "Tarde", "Carlos Rojas",
            [("Belcorp", "Caída del enlace WAN en sede Lima; failover automático a enlace secundario."),
             ("Texmoda", "Alerta de CPU alta en FortiGate; sin impacto en servicio.")],
            nuevos=[
                ("pendiente", "Belcorp", "Confirmar con ISP causa de caída del enlace principal (TK-48213)."),
                ("pendiente", "Cirion", "Revisar latencia en portal SWS Colombia."),
                ("seguimiento", "Coomeva", "TK-50102 – intermitencia VPN site-to-site, en análisis con proveedor."),
                ("visita", "CENDIS", "Visita técnica programada para revisión de APs piso 2."),
                ("observacion", "", "Copiar el reporte a Kelwin, Javier y Miguel."),
            ])

        crear_turno(db, d2, "Noche", "Ana Torres",
            [("Cirion", "Latencia normalizada en SWS Colombia tras reinicio de balanceador."),
             ("Draga", "Pérdida de telemetría del equipo en Draga durante 15 minutos, restablecida.")],
            completar={"Revisar latencia en portal SWS Colombia."},
            nuevos=[("seguimiento", "Draga", "TK-50177 – monitoreo del enlace satelital de Draga.")])

        crear_turno(db, d1, "Mañana", "Luis Pérez",
            [("Belcorp", "ISP confirma falla de fibra; enlace principal restablecido a las 07:40.")],
            completar={"Confirmar con ISP causa de caída del enlace principal (TK-48213)."},
            nuevos=[("pendiente", "Texmoda", "Programar ventana para actualizar firmware del FortiGate.")])

        crear_turno(db, d1, "Tarde", "Carlos Rojas",
            [("Coomeva", "Proveedor ajusta parámetros DPD; túnel estable durante 4 horas."),
             ("CENDIS", "Visita técnica reprogramada para mañana.")],
            nuevos=[("pendiente", "Colpatria", "Validar respaldo de configuraciones trimestral.")])

        crear_turno(db, d1, "Noche", "Ana Torres",
            [("Draga", "Enlace satelital estable; sin pérdidas de telemetría.")],
            completar={"TK-50177 – monitoreo del enlace satelital de Draga."})

        crear_turno(db, hoy, "Mañana", "Luis Pérez",
            [("CENDIS", "Visita técnica realizada: se reemplazó switch PoE del piso 2."),
             ("Coomeva", "TK-50102 cerrado por el proveedor tras 24 h sin caídas.")],
            completar={"Visita técnica programada para revisión de APs piso 2.", "TK-50102 – intermitencia VPN site-to-site, en análisis con proveedor."})
        print("Turnos de ejemplo creados")

    # Informes con formato anterior (basado en eventos) → se regeneran con el formato actual
    for inf in db.query(Informe).all():
        if "resumen_secciones" not in inf.contenido and not inf.contenido.get("documento"):
            db.delete(inf)
    db.commit()

    if db.query(Informe).count() == 0:
        desde, hasta = date.today() - timedelta(days=30), date.today()
        params = {"disponibilidad": "99.82", "sla_objetivo": "99.5",
                  "observaciones": "Servicio estable salvo un evento controlado por failover.",
                  "conclusiones": "Se mantiene el cumplimiento del SLA contratado."}
        db.add(Informe(empresa="Belcorp", tipo="mensual", fecha_desde=desde, fecha_hasta=hasta,
                       resumen="Informe mensual de disponibilidad", parametros=params,
                       contenido=construir_contenido(db, "Belcorp", "mensual", desde, hasta,
                                                     "Informe mensual de disponibilidad", params)))
        db.commit()

    # ---------- Informe Coomeva de ejemplo (réplica del PPTX "Instalación AP Coomeva Bogotá Calle 102") ----------
    if not db.query(Informe).filter(Informe.tipo == "coomeva_instalacion").first():
        assets = Path(__file__).parent / "seed_assets" / "coomeva"
        if assets.is_dir():
            def cargar(nombre: str) -> dict:
                datos = (assets / nombre).read_bytes()
                img = Imagen(nombre=nombre, mime="image/jpeg", tamano=len(datos), datos=datos)
                db.add(img)
                db.flush()
                return {"id": img.id, "caption": ""}

            def sec(clave, titulo, banner, archivos, tipo="evidencia"):
                return {"clave": clave, "titulo": titulo, "banner": banner, "tipo": tipo, "imagenes": [cargar(a) for a in archivos]}

            serial = "FJC29181SN0"
            datos = {
                "general": {"cliente": "Coomeva", "ciudad": "Bogotá", "ubicacion": "Calle 102", "fecha": "2026-11-06",
                            "subtitulo": "", "tecnicos": ["Carlos Rojas"]},
                "actividades": {k: True for k in ["inventario", "validacion_infra", "verificacion_equipos", "preparacion_puntos",
                                                  "instalacion_config", "pruebas", "validacion_inalambrica", "evidencias", "conclusiones"]},
                "actividadesExtra": [],
                "equipos": [{"equipo": "AP", "marca": "Cisco", "referencia": "C9115AXI-A", "serial": serial,
                             "mac": "2C:EB:E7:06:67:78", "ip": "10.141.0.107", "ubicacion": "Puerto 14"}],
                "instalacion": {"switchNombre": "", "puertoSwitch": "14", "ubicacionExacta": "segundo piso, sala de espera de Cita Exprés",
                                "plataforma": "plataforma de gestión", "ssids": ["Visitantes"]},
                "secciones": [
                    sec("punto_red", "Validación de punto de red", "Punto de red e infraestructura", ["s04_1.jpg", "s04_2.jpg"]),
                    sec("verificacion_ap", "Verificación del Access Point Cisco", f"Access Point Cisco - {serial}", ["s05_1.jpg", "s05_2.jpg"]),
                    sec("verificacion_etiqueta", "Verificación de los Access Point Cisco", f"Access Point Cisco - {serial}", ["s06_1.jpg"]),
                    sec("preparacion", "Instalación del equipo AP", "Validación y preparación del punto físico", ["s07_1.jpg", "s07_2.jpg"]),
                    sec("instalacion", "Instalación del equipo AP", "Instalación del Access Point Cisco", ["s08_1.jpg", "s08_2.jpg"]),
                    sec("conectividad", "Pruebas de conectividad", "Validación de conectividad del AP", ["s09_1.jpg"]),
                    sec("ssids", "Pruebas de conectividad", "Validacion SSIDs", ["s10_1.jpg", "s10_2.jpg", "s10_3.jpg", "s10_4.jpg"]),
                    sec("acta", "Acta de entrega", "", [], tipo="acta"),
                ],
                "conclusiones": [
                    "Se realizó la instalación del Access Point Cisco referencia C9115AXI-A, serial FJC29181SN0, en la sede Coomeva Bogotá – Calle 102, específicamente en el segundo piso, sala de espera de Cita Exprés.",
                    "El AP quedó conectado al puerto 14 del switch, dejando establecida su conexión con la infraestructura de red de la sede.",
                    "Se validó la integración y sincronización del equipo en la plataforma de gestión, garantizando su administración y monitoreo centralizado.",
                    "Se llevaron a cabo pruebas de navegación y conectividad sobre el AP instalado, confirmando un rendimiento óptimo.",
                    "El servicio se entrega a satisfacción del cliente, operando bajo los estándares de calidad establecidos.",
                ],
                "opciones": {"numeracion": True},
            }
            db.add(Informe(empresa="Coomeva", tipo="coomeva_instalacion", fecha_desde=date(2026, 11, 6), fecha_hasta=date(2026, 11, 6),
                           resumen="Informe Técnico de Configuración de APs e Instalación de AP · Coomeva Bogotá – Calle 102",
                           parametros=CoomevaDatos.model_validate(datos).model_dump(mode="json"),
                           contenido={"titulo": "Coomeva Bogotá – Calle 102 · Instalación de AP", "documento": True}))
            db.commit()
            print("Informe Coomeva de ejemplo creado")


    # ---------- Wiki / Knowledge Base ----------
    WIKI = [
        {
            "title": "Configuración Básica de IP de Gestión y SSH en Switch Aruba CX 6100",
            "category": "Aruba / Switches",
            "author": "Jonathan Ramos",
            "excerpt": "Guía paso a paso para asignar IP estática /24 en la interfaz VLAN 1, puerta de enlace predeterminada y habilitación del servicio SSH en switches de la serie ArubaOS-CX.",
            "tags": ["Aruba", "Switches", "ArubaOS-CX", "SSH", "Procedimientos"],
            "content": """Esta guía deja un switch **Aruba CX 6100** nuevo (o restablecido de fábrica) accesible por red para su gestión remota.

## Antes de empezar
- Conecta por consola (puerto serial o USB-C, 115200 8N1) con el usuario `admin` sin contraseña.
- Confirma con el cliente la IP libre, la máscara y el gateway de la VLAN de gestión.
- Ten a mano el nombre del sitio para identificar el equipo en Aruba Central.

## Procedimiento
1. Entra al modo de configuración global con `configure terminal`.
2. Selecciona la interfaz `vlan 1`, quita el DHCP y asigna la IP estática 192.168.100.10/24.
3. Levanta la interfaz con `no shutdown`.
4. Define la ruta por defecto hacia el gateway 192.168.100.254.
5. Habilita el servidor SSH y crea el usuario administrador.
6. Guarda la configuración con `write memory` para que sobreviva a un reinicio.

## Validación
- `show interface vlan 1` debe mostrar la IP y el estado **up**.
- `show ip route` debe listar la ruta 0.0.0.0/0.
- Desde tu equipo: `ping 192.168.100.10` y luego `ssh admin@192.168.100.10`.

## Notas importantes
- **Cambia la contraseña de ejemplo** y guarda la definitiva en el Vault de credenciales; no la dejes en tickets ni chats.
- Si la VLAN 1 no es tu VLAN de gestión, repite el procedimiento sobre la VLAN correspondiente.
- En producción, restringe SSH por ACL a las IPs del NOC.""",
            "cli_commands": """configure terminal
interface vlan 1
  no ip address dhcp
  ip address 192.168.100.10/24
  no shutdown
  exit
ip route 0.0.0.0/0 192.168.100.254
ssh server enable
user admin password plaintext MiClaveSegura123!
write memory""",
        },
        {
            "title": "Diagnóstico de VPN IPsec Site-to-Site Intermitente en FortiGate",
            "category": "Fortinet / VPN",
            "author": "NOC Team",
            "excerpt": "Checklist para diagnosticar caídas intermitentes de un túnel IPsec: estado de fase 1 y 2, depuración IKE y ajuste de DPD antes de escalar con el proveedor.",
            "tags": ["Fortinet", "VPN", "Coomeva", "Troubleshooting", "Procedimientos"],
            "content": """Procedimiento de primer nivel para túneles IPsec site-to-site que suben y bajan (caso típico: intermitencias de VPN reportadas por el cliente).

## Síntomas
- Pérdida de ping entre sedes por periodos cortos.
- El túnel aparece **down** y se levanta solo en minutos.
- Mensajes de DPD o *negotiation timeout* en el log.

## Pasos
1. Verifica el estado de los túneles y anota cuánto lleva activo cada uno (SA lifetime).
2. Revisa la fase 1: debe mostrar el peer remoto y estado *established*.
3. Revisa la fase 2: confirma selectores (subredes local/remota) idénticos en ambos extremos.
4. Si el túnel cae, activa la depuración IKE filtrando por la IP del peer y reproduce la caída.
5. Si ves *DPD timeout*, ajusta DPD a `on-idle` con reintentos más tolerantes.
6. Documenta hora de cada caída y abre ticket con el proveedor adjuntando la depuración.

## Cuándo escalar
- Caídas que coinciden con cortes del enlace de la ISP.
- Diferencias de proposals (cifrado, DH, lifetime) que no puedes corregir en tu extremo.
- Más de 3 caídas en 24 h tras ajustar DPD.

> Recuerda apagar la depuración al terminar: deja la CPU del equipo exigida si queda activa.""",
            "cli_commands": """get vpn ipsec tunnel summary
diagnose vpn ike gateway list
diagnose vpn tunnel list
diagnose vpn ike log-filter dst-addr4 <IP_PEER>
diagnose debug application ike -1
diagnose debug enable
# reproducir la caída y revisar la salida
diagnose debug disable
diagnose debug reset
config vpn ipsec phase1-interface
  edit "<NOMBRE_VPN>"
    set dpd on-idle
    set dpd-retryinterval 10
    set dpd-retrycount 3
  next
end""",
        },
    ]
    for w in WIKI:
        slug = slugify(w["title"])
        if not db.query(WikiArticle).filter_by(slug=slug).first():
            db.add(WikiArticle(slug=slug, **w))
    db.commit()


    # ---------- Parafiscales / ARL ----------
    if db.query(Parafiscal).count() == 0:
        periodo = date.today().strftime("%Y-%m")
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        for nombre, cedula in [("Julian Herrera", "1012345678"), ("Miguel Ángel Torres", "80123456"), ("Condori Quispe", "1098765432")]:
            interno = f"seed-{cedula}-{periodo}.pdf"
            (UPLOAD_DIR / interno).write_bytes(pdf_demo(["PLANILLA DE APORTES - PARAFISCALES / ARL (EJEMPLO)",
                                                        f"Tecnico: {nombre}", f"Cedula: {cedula}", f"Periodo: {periodo}",
                                                        "Documento de prueba generado por seed.py"]))
            tec = Tecnico(nombre=nombre, cedula=cedula)
            db.add(tec)
            db.flush()
            db.add(Parafiscal(tecnico_id=tec.id, periodo=periodo,
                              filename=f"Planilla_{nombre.split()[0]}_{periodo}.pdf", file_path=interno))
        db.commit()
        print("Parafiscales de ejemplo creados")

    # ---------- Casos de soporte ----------
    if db.query(SupportCase).count() == 0:
        db.add_all([
            SupportCase(vendor="Starlink", case_number="TK-88219", client="Coorserpark", numero=1, status="En progreso", priority="Alta",
                        title="Intermitencia en enlace satelital", assigned_to="Jaider",
                        notes="Se envió log de consola y capturas de pérdida de paquetes. Esperando respuesta de Starlink."),
            SupportCase(vendor="HPE", case_number="CAS-12345-X89", client="Planta", numero=2, status="En progreso", priority="Media",
                        title="Solicitud de reemplazo RMA por falla en fuente de poder", assigned_to="Carlos Rojas",
                        notes="HPE validó el diagnóstico. Esperando reemplazo RMA."),
            SupportCase(vendor="Meraki", case_number="MRK-4471290", client="Texmoda", numero=3, status="Cerrado", priority="Baja",
                        title="Desconexión de APs en dashboard", assigned_to="Jaider",
                        notes="Causa: licencia vencida. Renovada y APs en línea; caso cerrado."),
        ])
        db.commit()
        print("Casos de soporte de ejemplo creados")

    print(f"Seed OK · credenciales={db.query(Credential).count()} turnos={db.query(Turno).count()} informes={db.query(Informe).count()} wiki={db.query(WikiArticle).count()} parafiscales={db.query(Parafiscal).count()} casos={db.query(SupportCase).count()}")
finally:
    db.close()
