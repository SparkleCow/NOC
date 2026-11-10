export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      colors: {
        // Acento corporativo: azul acero desaturado (derivado del logo, sin neón)
        brand: { 300: '#9ec1e0', 400: '#6fa3d0', 500: '#4a86bd', 600: '#3b6fa1', 700: '#315a84', 800: '#27476a', 900: '#1d3550' },
        // Superficies: slate neutro y suave. 950 = canvas, 900 = tarjetas, 800 = hover/elevado
        noc: { 950: '#0b0f17', 900: '#111722', 800: '#171e2b', 700: '#222b3b', 600: '#2f3a50' },
      },
    },
  },
  plugins: [],
}
