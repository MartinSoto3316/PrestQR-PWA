import { defineConfig, devices } from '@playwright/test'

// Pruebas de sistema: se compila la PWA (con su service worker), se sirve con `vite preview`
// y se usa en un navegador real con tamaño de celular, contra la API simulada.
// Puertos propios para no chocar con `npm run dev`, `npm run preview` ni con la API local.
const PUERTO_APP = 4179
const PUERTO_API = 5299
const URL_APP = `http://localhost:${PUERTO_APP}`
const URL_API = `http://127.0.0.1:${PUERTO_API}`

export default defineConfig({
  testDir: 'tests/sistema',
  testMatch: '**/*.spec.js',
  // La API simulada guarda un solo estado en memoria: las pruebas van una por una.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Pixel 7'],
    viewport: { width: 360, height: 740 }, // ancho mínimo soportado (CA-19)
    baseURL: URL_APP,
    locale: 'es-MX',
    timezoneId: 'America/Hermosillo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node tests/sistema/api-simulada.js',
      url: `${URL_API}/api/salud`,
      env: { PUERTO_API: String(PUERTO_API) },
      reuseExistingServer: false,
    },
    {
      command: `npx vite build --outDir dist-pruebas && npx vite preview --outDir dist-pruebas --port ${PUERTO_APP} --strictPort`,
      url: URL_APP,
      // Estas variables tienen prioridad sobre .env.production: la app NO usa la API desplegada.
      env: { VITE_API_URL: '/api', VITE_API_PROXY: URL_API },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
