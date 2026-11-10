// Registro de formatos de informe específicos por empresa.
// Para añadir otro cliente (p. ej. Coomeva): crear su Builder (+ documento) y registrarlo aquí.
import { lazy } from 'react'

// Carga diferida: paged.js (pesado) solo se descarga al abrir un formato propio.
const BelcorpBuilder = lazy(() => import('./BelcorpBuilder'))

const CoomevaBuilder = lazy(() => import('./CoomevaBuilder'))

export const FORMATOS = [
  {
    id: 'coomeva_instalacion',
    empresa: 'coomeva',
    nombre: 'Informe técnico de instalación / configuración de APs',
    descripcion: 'Formato Coomeva (presentación horizontal): portada, proceso realizado, inventario de equipos, registro fotográfico, acta y conclusiones.',
    Builder: CoomevaBuilder,
  },
  {
    id: 'belcorp_mantenimiento',
    empresa: 'belcorp',
    nombre: 'Informe de mantenimiento / visita técnica',
    descripcion: 'Formato Belcorp: limpieza, actualización de firmware, instalación de APs, cambio de switches, con tabla de contenido, ilustraciones y tablas.',
    Builder: BelcorpBuilder,
  },
]

export const formatosDe = (empresa) => FORMATOS.filter((f) => f.empresa === (empresa || '').trim().toLowerCase())
export const formatoPorId = (id) => FORMATOS.find((f) => f.id === id)
