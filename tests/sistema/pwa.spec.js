import { buscarCodigo, entrarComoAdmin, expect, menu, test } from './ayudas.js'

// Espera a que el service worker esté activo y controle la página.
const esperarServiceWorker = (page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null)

const esperarEnCache = (page, ruta) => expect.poll(() => page.evaluate(
  async (r) => Boolean(await caches.match(r, { cacheName: 'api', ignoreVary: true })), ruta)).toBe(true)

test('el manifest permite instalar la app y sus íconos existen (CA-24)', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await request.get(href)).json()
  expect(manifest).toMatchObject({ name: 'PrestQR', display: 'standalone', start_url: '/' })
  expect(manifest.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  for (const icono of manifest.icons) {
    const respuesta = await request.get(`/${icono.src}`)
    expect(respuesta.headers()['content-type'], icono.src).toBe('image/png')
  }
})

test('sin conexión abre, muestra lo ya consultado y no deja registrar (CA-22)', async ({ page, context }) => {
  await page.goto('/')
  await esperarServiceWorker(page)
  await entrarComoAdmin(page)
  await menu(page, 'Equipos').click()
  await expect(page.getByText('Laptop #001')).toBeVisible()
  // NetworkFirst guarda la respuesta después de entregarla.
  await esperarEnCache(page, '/api/equipos')

  await context.setOffline(true)
  // Algo que no está guardado debe fallar: confirma que de verdad no hay red.
  expect(await page.evaluate(() => fetch('/api/salud').then(() => 'con red', () => 'sin red'))).toBe('sin red')
  await page.reload()
  await expect(page.getByText('Laptop #001')).toBeVisible()
  await expect(page.getByText('Sin conexión a internet')).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText('Sin conexión a internet')).toHaveCount(0)
  await menu(page, 'Escanear').click()
  await buscarCodigo(page, 'CAM-001')
  const confirmar = page.getByRole('button', { name: 'Confirmar devolución' })
  await expect(confirmar).toBeEnabled()
  await context.setOffline(true)
  await expect(confirmar).toBeDisabled()
})

test('al cerrar sesión se borran los datos guardados para el siguiente usuario', async ({ page }) => {
  await page.goto('/')
  await esperarServiceWorker(page)
  await entrarComoAdmin(page)
  await esperarEnCache(page, '/api/estadisticas')
  await page.getByTitle('Cerrar sesión').click()
  await expect(page).toHaveURL(/#\/login/)
  expect(await page.evaluate(() => caches.has('api'))).toBe(false)
})
