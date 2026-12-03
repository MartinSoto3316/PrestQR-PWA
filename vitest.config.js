import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// Configuración aparte de vite.config.js: estas pruebas no necesitan el service worker ni las devtools.
// Las pruebas de sistema usan Playwright (ver playwright.config.js).
// La zona horaria del negocio (D-A10), para que el resultado no dependa de la computadora o del CI.
process.env.TZ = 'America/Hermosillo'

const proyecto = (name) => ({
  extends: true,
  test: {
    name,
    include: [`tests/${name}/**/*.test.js`],
  },
})

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    restoreMocks: true,
    unstubGlobals: true,
    projects: [proyecto('unitarias'), proyecto('integracion')],
    coverage: {
      include: ['src/**/*.{js,vue}'],
      // El service worker solo corre en un navegador real: lo cubren las pruebas de sistema.
      exclude: ['src/main.js', 'src/sw.js'],
      reporter: ['text', 'html'],
    },
  },
})
