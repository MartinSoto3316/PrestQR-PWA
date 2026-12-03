import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/api', () => ({ api: vi.fn() }))

import { api } from '@/services/api'
import { cancelarPushAlCerrarSesion, usePush } from '@/composables/usePush'

const { estado, ocupado, revisar, activar, desactivar } = usePush()

let suscripcion
let pushManager

// Simula un navegador con service worker y push.
function simularNavegador({ permiso = 'default', suscrito = false } = {}) {
  suscripcion = {
    endpoint: 'https://push.ejemplo/1',
    toJSON: () => ({ endpoint: 'https://push.ejemplo/1' }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  }
  pushManager = {
    getSubscription: vi.fn().mockResolvedValue(suscrito ? suscripcion : null),
    subscribe: vi.fn().mockResolvedValue(suscripcion),
  }
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission: permiso, requestPermission: vi.fn().mockResolvedValue(permiso) })
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue({ pushManager }) },
  })
}

beforeEach(() => {
  api.mockReset()
  api.mockResolvedValue({ clavePublica: 'AQ-_' })
  simularNavegador()
})

describe('revisar', () => {
  it('no-soportado si no hay service worker registrado', async () => {
    navigator.serviceWorker.getRegistration.mockResolvedValue(undefined)
    await revisar()
    expect(estado.value).toBe('no-soportado')
  })

  it('bloqueado si el usuario negó el permiso', async () => {
    simularNavegador({ permiso: 'denied' })
    await revisar()
    expect(estado.value).toBe('bloqueado')
  })

  it('sin-servidor si la API no tiene clave VAPID', async () => {
    api.mockResolvedValue({ clavePublica: null })
    await revisar()
    expect(estado.value).toBe('sin-servidor')
  })

  it('inactivo si todavía no está suscrito', async () => {
    await revisar()
    expect(estado.value).toBe('inactivo')
  })

  it('activo si ya estaba suscrito, y lo vuelve a registrar en la API', async () => {
    simularNavegador({ permiso: 'granted', suscrito: true })
    await revisar()
    expect(estado.value).toBe('activo')
    expect(api).toHaveBeenCalledWith('/notificaciones/suscripcion', { method: 'POST', body: { endpoint: suscripcion.endpoint } })
  })
})

describe('activar', () => {
  it('suscribe el celular con la clave convertida a bytes', async () => {
    simularNavegador({ permiso: 'granted' })
    await activar()
    const opciones = pushManager.subscribe.mock.calls[0][0]
    expect(opciones.userVisibleOnly).toBe(true)
    expect([...opciones.applicationServerKey]).toEqual([1, 15, 191]) // "AQ-_" en base64url
    expect(estado.value).toBe('activo')
    expect(ocupado.value).toBe(false)
  })

  it('reemplaza una suscripción vieja hecha con otra clave', async () => {
    simularNavegador({ permiso: 'granted', suscrito: true })
    pushManager.subscribe.mockRejectedValueOnce(new Error('InvalidStateError'))
    await activar()
    expect(suscripcion.unsubscribe).toHaveBeenCalledOnce()
    expect(pushManager.subscribe).toHaveBeenCalledTimes(2)
    expect(estado.value).toBe('activo')
  })

  it('explica qué hacer si se niega el permiso', async () => {
    simularNavegador({ permiso: 'denied' })
    await expect(activar()).rejects.toThrow('Bloqueaste las notificaciones')
    expect(estado.value).toBe('bloqueado')
    expect(ocupado.value).toBe(false)
  })
})

it('desactivar da de baja el navegador aunque la API no responda', async () => {
  simularNavegador({ permiso: 'granted', suscrito: true })
  api.mockRejectedValue(new Error('Sin red'))
  await desactivar()
  expect(suscripcion.unsubscribe).toHaveBeenCalledOnce()
  expect(estado.value).toBe('inactivo')
})

describe('cancelarPushAlCerrarSesion', () => {
  it('avisa a la API y cancela la suscripción', async () => {
    simularNavegador({ permiso: 'granted', suscrito: true })
    const avisar = vi.fn().mockResolvedValue(null)
    await cancelarPushAlCerrarSesion(avisar)
    expect(avisar).toHaveBeenCalledWith(suscripcion.endpoint)
    expect(suscripcion.unsubscribe).toHaveBeenCalledOnce()
  })

  it('no espera más de 3 s si la API está dormida', async () => {
    vi.useFakeTimers()
    try {
      simularNavegador({ permiso: 'granted', suscrito: true })
      const cierre = cancelarPushAlCerrarSesion(() => new Promise(() => {}))
      await vi.advanceTimersByTimeAsync(3000)
      await cierre
      expect(suscripcion.unsubscribe).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('nunca impide cerrar sesión', async () => {
    navigator.serviceWorker.getRegistration.mockRejectedValue(new Error('falló'))
    await expect(cancelarPushAlCerrarSesion(vi.fn())).resolves.toBeUndefined()
  })
})
