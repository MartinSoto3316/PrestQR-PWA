import { beforeEach, describe, expect, it, vi } from 'vitest'

// Se aísla el cliente de la API: sesión, router y red son falsos.
const { auth, router } = vi.hoisted(() => ({
  auth: { token: null, cerrarSesion: vi.fn() },
  router: { replace: vi.fn() },
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => auth }))
vi.mock('@/router', () => ({ default: router }))

import { api, ApiError } from '@/services/api'

const responder = (status, cuerpo) =>
  vi.fn().mockResolvedValue(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status }))

beforeEach(() => {
  auth.token = null
  auth.cerrarSesion.mockReset()
  router.replace.mockReset()
})

describe('petición', () => {
  it('usa GET sin token ni cuerpo por defecto', async () => {
    const fetch = responder(200, [{ id: 1 }])
    vi.stubGlobal('fetch', fetch)

    await expect(api('/equipos')).resolves.toEqual([{ id: 1 }])
    const [url, opciones] = fetch.mock.calls[0]
    expect(url).toBe('/api/equipos')
    expect(opciones).toEqual({ method: 'GET', headers: {}, body: undefined })
  })

  it('agrega el token JWT y serializa el cuerpo', async () => {
    auth.token = 'abc'
    const fetch = responder(201, { id: 9 })
    vi.stubGlobal('fetch', fetch)

    await api('/equipos', { method: 'POST', body: { nombre: 'Laptop' } })
    const opciones = fetch.mock.calls[0][1]
    expect(opciones.method).toBe('POST')
    expect(opciones.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer abc' })
    expect(JSON.parse(opciones.body)).toEqual({ nombre: 'Laptop' })
  })

  it('devuelve null cuando la API responde 204', async () => {
    vi.stubGlobal('fetch', responder(204))
    await expect(api('/equipos/1', { method: 'DELETE' })).resolves.toBeNull()
  })
})

describe('errores', () => {
  it.each([
    ['detail', { title: 'Conflicto', detail: 'El equipo ya está prestado.' }, 'El equipo ya está prestado.'],
    ['el primer error de validación', { title: 'Inválido', errors: { Nombre: ['El nombre es obligatorio.'] } }, 'El nombre es obligatorio.'],
  ])('el mensaje sale de %s', async (_, cuerpo, mensaje) => {
    vi.stubGlobal('fetch', responder(409, cuerpo))
    await expect(api('/x')).rejects.toMatchObject({ message: mensaje, status: 409 })
  })

  // Sin detail ni errores de validación no se muestra el title (ASP.NET lo manda en inglés)
  // ni el código HTTP: se usa un mensaje genérico entendible según el status.
  it.each([
    ['solo title', 409, { title: 'Conflict' }, 'No se pudo completar la acción. Intenta de nuevo.'],
    ['cuerpo vacío', 404, {}, 'Esta sección no está disponible por ahora. Intenta más tarde.'],
    ['403', 403, {}, 'No tienes permiso para ver esta información.'],
    ['500', 500, {}, 'Hubo un error en el sistema. Intenta de nuevo en unos minutos.'],
  ])('mensaje genérico: %s', async (_, status, cuerpo, mensaje) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', responder(status, cuerpo))
    await expect(api('/x')).rejects.toMatchObject({ message: mensaje, status })
  })

  it('soporta respuestas que no son JSON', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))
    await expect(api('/x')).rejects.toMatchObject({
      message: 'Hubo un error en el sistema. Intenta de nuevo en unos minutos.',
      status: 502,
    })
  })

  it('si no hay respuesta lanza ApiError con status 0 y un mensaje sin términos técnicos', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await api('/x').catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(0)
    expect(error.message).toBe('No se pudo conectar con PrestQR. Revisa tu internet e intenta de nuevo en un momento.')
    expect(error.message).not.toMatch(/API|servidor/)
  })

  it('sin internet explica que esa información no está guardada en el celular', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await api('/x').catch((e) => e)
    expect(error.status).toBe(0)
    expect(error.message).toContain('Sin conexión a internet')
    expect(error.message).toContain('no está guardada en el celular')
  })
})

describe('401', () => {
  it('con sesión, la cierra y vuelve al login', async () => {
    auth.token = 'vencido'
    vi.stubGlobal('fetch', responder(401, { title: 'No autorizado' }))
    await expect(api('/equipos')).rejects.toMatchObject({ status: 401 })
    expect(auth.cerrarSesion).toHaveBeenCalledOnce()
    expect(router.replace).toHaveBeenCalledWith({ name: 'login' })
  })

  it('sin sesión (contraseña incorrecta) solo informa el error', async () => {
    vi.stubGlobal('fetch', responder(401, { detail: 'Correo o contraseña incorrectos.' }))
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toThrow('Correo o contraseña incorrectos.')
    expect(auth.cerrarSesion).not.toHaveBeenCalled()
    expect(router.replace).not.toHaveBeenCalled()
  })
})
