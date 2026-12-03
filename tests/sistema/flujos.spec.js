import { buscarCodigo, entrarComoAdmin, entrarComoAlumno, expect, llenarLogin, menu, test } from './ayudas.js'

test('préstamo y devolución completos, vistos por el administrador y por el alumno', async ({ page, browser }) => {
  await entrarComoAdmin(page)
  await menu(page, 'Escanear').click()

  // Prestar (CA-05: minúsculas y espacios)
  await buscarCodigo(page, 'lap-001 ')
  await expect(page.getByText('Laptop #001')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Registrar préstamo' })).toBeDisabled()
  await page.getByPlaceholder('Nombre o matrícula').fill('mar')
  await expect(page.getByRole('button', { name: /Mario Ruiz/ })).toBeDisabled() // cuenta desactivada
  await page.getByRole('button', { name: /María López/ }).click()
  await page.getByLabel('Observaciones').fill('Con cargador')
  await page.getByRole('button', { name: 'Registrar préstamo' }).click()
  await expect(page.getByRole('status')).toHaveText('Préstamo registrado')

  // La alumna lo ve desde su propio celular
  const otroCelular = await browser.newContext()
  const alumna = await otroCelular.newPage()
  await entrarComoAlumno(alumna)
  await expect(alumna.getByText('Laptop #001')).toBeVisible()
  await expect(alumna.getByText('Faltan 7 días')).toBeVisible()

  // Al buscarlo de nuevo, solo se puede devolver (CA-12, CA-14)
  await buscarCodigo(page, 'LAP-001')
  await expect(page.getByText('Con cargador')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Registrar préstamo' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Confirmar devolución' }).click()
  await expect(page.getByRole('status')).toHaveText('Devolución registrada')

  // Vuelve a estar disponible (CA-15) y queda en el historial de la alumna
  await buscarCodigo(page, 'LAP-001')
  await expect(page.getByText('Disponible')).toBeVisible()
  await alumna.reload()
  await expect(alumna.locator('.mp-fila')).toContainText('Laptop #001')
  await otroCelular.close()
})

test('dos celulares no pueden devolver el mismo préstamo (CA-16)', async ({ page, context }) => {
  await entrarComoAdmin(page)
  const otra = await context.newPage()
  for (const p of [page, otra]) {
    await p.goto('/#/escanear')
    await buscarCodigo(p, 'CAM-001')
    await expect(p.getByRole('button', { name: 'Confirmar devolución' })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Confirmar devolución' }).click()
  await expect(page.getByRole('status')).toHaveText('Devolución registrada')
  await otra.getByRole('button', { name: 'Confirmar devolución' }).click()
  await expect(otra.getByText('El préstamo ya fue devuelto.')).toBeVisible()
})

test('alta de un equipo: genera su QR y aparece en la lista', async ({ page }) => {
  await entrarComoAdmin(page)
  await menu(page, 'Equipos').click()
  await page.getByRole('link', { name: 'Nuevo equipo' }).click()
  await page.getByLabel('Código QR').fill('ARD-001')
  await page.getByLabel('Nombre').fill('Kit Arduino')
  await page.getByRole('button', { name: 'Registrar equipo' }).click()

  await expect(page.getByAltText('Código QR de ARD-001')).toBeVisible()
  const descarga = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar QR' }).click()
  expect((await descarga).suggestedFilename()).toBe('QR-ARD-001.png')

  await page.getByRole('link', { name: 'Volver' }).click()
  await expect(page.locator('.lista')).toContainText('Kit Arduino')
})

test('la sesión sobrevive a recargar y se borra al salir', async ({ page }) => {
  await entrarComoAdmin(page)
  await page.reload()
  await expect(page).toHaveURL(/#\/dashboard/)
  await page.getByTitle('Cerrar sesión').click()
  await expect(page).toHaveURL(/#\/login/)
  await page.goto('/#/equipos')
  await expect(page).toHaveURL(/#\/login/)
})

test('con datos incorrectos no entra', async ({ page }) => {
  await llenarLogin(page, 'admin@prueba.mx', 'incorrecta')
  await expect(page.getByRole('status')).toHaveText('Correo o contraseña incorrectos.')
  await expect(page).toHaveURL(/#\/login/)
})

test('un alumno no puede abrir pantallas del administrador (CA-28)', async ({ page }) => {
  await entrarComoAlumno(page)
  await expect(menu(page, 'Escanear')).toHaveCount(0)
  await page.goto('/#/escanear')
  await expect(page).toHaveURL(/#\/mis-prestamos/)
})

test('a 360 px ninguna pantalla se desplaza en horizontal (CA-19)', async ({ page }) => {
  await entrarComoAdmin(page)
  for (const ruta of ['dashboard', 'escanear', 'equipos', 'equipos/1', 'equipos/nuevo', 'prestamos', 'alumnos', 'alumnos/nuevo']) {
    await page.goto(`/#/${ruta}`)
    await expect(page.locator('.pantalla h1')).toBeVisible()
    await page.waitForLoadState('networkidle')
    // No se compara con innerWidth: en modo móvil crece junto con el contenido que se desborda.
    const ancho = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(ancho, ruta).toBeLessThanOrEqual(360)
  }
})
