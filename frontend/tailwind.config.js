import colors from 'tailwindcss/colors'

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Interfaz: IBM Plex Sans (herencia de infraestructura, legible en jornadas largas)
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        // Datos: horas, fechas, conteos, IDs, IPs, cédulas, periodos
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      colors: {
        // Texto y neutros: zinc en lugar de slate (sin el tinte azulado)
        slate: colors.zinc,
        // Acento: acero del logo, apagado. Solo foco, ítem activo y enlaces.
        brand: { 300: '#b4c4d4', 400: '#93a9c0', 500: '#6f8aa6', 600: '#56708c', 700: '#445a72', 800: '#34465a', 900: '#263443' },
        // Superficies grafito. 950 = lienzo, 900 = panel, 800 = elevado/hover, 700 = borde, 600 = borde fuerte
        noc: { 950: '#141517', 900: '#1b1c1f', 800: '#232428', 700: '#2e3035', 600: '#3d4047' },
        // Plata de la placa del logo
        plate: '#eceef1',
      },
    },
  },
  plugins: [],
}
