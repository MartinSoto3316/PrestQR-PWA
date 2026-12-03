import { afterEach, beforeEach, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import App from '@/App.vue'
import router from '@/router'

// Se monta la app completa (App + router + Pinia + vistas reales).
// Lo único falso es la red (fetch) y la cámara (cada archivo que la usa simula vue-qrcode-reader).

let wrapper
let llamadas
let noSimuladas

beforeEach(() => {
  localStorage.clear()
  llamadas = []
  noSimuladas = []
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  // Si la app pidió algo que la prueba no definió, la prueba falla con un mensaje claro.
  expect(noSimuladas, 'peticiones sin simular').toEqual([])
})

export const error = (status, detail) => ({ __status: status, detail })

/**
 * Define las respuestas de la API: { 'GET /equipos': [...], 'POST /prestamos': (body) => ({...}) }.
 * Devuelve la lista de llamadas hechas: [{ clave, body, headers }].
 */
export function simularApi(rutas) {
  vi.stubGlobal('fetch', async (url, { method, body, headers }) => {
    const clave = `${method} ${url.replace(/^\/api/, '')}`
    const datos = body === undefined ? undefined : JSON.parse(body)
    llamadas.push({ clave, body: datos, headers })
    if (!(clave in rutas)) {
      noSimuladas.push(clave)
      return new Response('{}', { status: 501 })
    }
    const definida = rutas[clave]
    const respuesta = await (typeof definida === 'function' ? definida(datos) : definida)
    if (respuesta?.__status) {
      return new Response(JSON.stringify({ detail: respuesta.detail }), { status: respuesta.__status })
    }
    return respuesta === null
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify(respuesta), { status: 200 })
  })
  return llamadas
}

export const sesionDe = (rol) => ({
  token: `jwt-${rol}`,
  expiraEn: new Date(Date.now() + 3_600_000).toISOString(),
  usuario: { id: 1, nombre: rol === 'admin' ? 'Encargado' : 'María López', email: `${rol}@uts.edu.mx`, rol },
})

/** Abre la app en una ruta, con la sesión de 'admin', de 'alumno' o sin sesión (null). */
export async function abrirApp(ruta, rol = null) {
  if (rol) localStorage.setItem('prestqr.sesion', JSON.stringify(sesionDe(rol)))
  const pinia = createPinia()
  setActivePinia(pinia)
  await router.push(ruta)
  wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await esperar()
  return wrapper
}

/** Deja terminar las peticiones simuladas y el renderizado. */
export async function esperar() {
  await flushPromises()
  await flushPromises()
}

export const rutaActual = () => router.currentRoute.value.name

/** Espera a que la app llegue a una ruta (la vista se importa la primera vez que se abre). */
export async function esperarRuta(nombre) {
  await vi.waitFor(() => expect(rutaActual()).toBe(nombre), { timeout: 5000 })
  await esperar()
}

export function boton(w, texto) {
  const encontrado = w.findAll('button').find((b) => b.text() === texto)
  if (!encontrado) throw new Error(`No hay un botón "${texto}". Pantalla: ${w.text()}`)
  return encontrado
}
