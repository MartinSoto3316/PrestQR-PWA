import { test as base, expect } from '@playwright/test'

export { expect }

export const test = base.extend({
  // Antes de cada prueba: datos iniciales y bloqueo de cualquier petición a la API real.
  datosIniciales: [async ({ context, request }, use) => {
    const respuesta = await request.post('/api/pruebas/reiniciar')
    expect(respuesta.ok(), 'la app debe estar usando la API simulada').toBe(true)
    await context.route('https://prestqr.onrender.com/**', (ruta) => ruta.abort())
    await use()
  }, { auto: true }],
})

export async function llenarLogin(page, email, password) {
  await page.goto('/')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
}

async function entrar(page, email, password) {
  await llenarLogin(page, email, password)
  await expect(page).not.toHaveURL(/login/)
}

export const entrarComoAdmin = (page) => entrar(page, 'admin@prueba.mx', 'admin12345')
export const entrarComoAlumno = (page) => entrar(page, 'maria@prueba.mx', 'alumno12345')

export const menu = (page, texto) => page.locator('.navegacion').getByRole('link', { name: texto })

export async function buscarCodigo(page, codigo) {
  await page.getByLabel('Código del equipo').fill(codigo)
  await page.getByRole('button', { name: 'Buscar' }).click()
}
