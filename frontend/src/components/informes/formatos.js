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
    nombre: 'Informe de visita técnica / mantenimiento',
    descripcion: 'Formato Belcorp: mantenimiento, actualización de firmware, reemplazo de equipos y actividades propias. Exporta a PDF y Word.',
    Builder: BelcorpBuilder,
  },
]

export const formatosDe = (empresa) => FORMATOS.filter((f) => f.empresa === (empresa || '').trim().toLowerCase())
export const formatoPorId = (id) => FORMATOS.find((f) => f.id === id)
