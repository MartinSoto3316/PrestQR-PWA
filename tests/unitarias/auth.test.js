import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@/services/api', () => ({ api: vi.fn() }))
vi.mock('@/composables/usePush', () => ({ cancelarPushAlCerrarSesion: vi.fn() }))
vi.mock('@/composables/useNotificaciones', () => ({ limpiarNotificaciones: vi.fn() }))

import { api } from '@/services/api'
import { cancelarPushAlCerrarSesion } from '@/composables/usePush'
import { limpiarNotificaciones } from '@/composables/useNotificaciones'
import { useAuthStore } from '@/stores/auth'

const CLAVE = 'prestqr.sesion'
const sesion = (rol, horas = 1) => ({
  token: 'jwt',
  expiraEn: new Date(Date.now() + horas * 3_600_000).toISOString(),
  usuario: { id: 1, nombre: 'Ana', rol },
})

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('sesión guardada', () => {
  it('sin nada guardado no hay sesión', () => {
    const auth = useAuthStore()
    expect(auth.autenticado).toBe(false)
    expect(auth.rol).toBeNull()
  })

  it('se recupera al volver a abrir la app', () => {
    localStorage.setItem(CLAVE, JSON.stringify(sesion('admin')))
    const auth = useAuthStore()
    expect(auth.autenticado).toBe(true)
    expect(auth.esAdmin).toBe(true)
  })

  it('un token vencido no cuenta como sesión', () => {
    localStorage.setItem(CLAVE, JSON.stringify(sesion('admin', -1)))
    expect(useAuthStore().autenticado).toBe(false)
  })
})

describe('iniciarSesion', () => {
  it('guarda el token y el usuario', async () => {
    const respuesta = sesion('alumno')
    api.mockResolvedValue(respuesta)
    const auth = useAuthStore()
    await auth.iniciarSesion('ana@uts.edu.mx', 'secreta123')

    expect(api).toHaveBeenCalledWith('/auth/login', { method: 'POST', body: { email: 'ana@uts.edu.mx', password: 'secreta123' } })
    expect(auth.rol).toBe('alumno')
    expect(auth.esAdmin).toBe(false)
    expect(JSON.parse(localStorage.getItem(CLAVE))).toEqual(respuesta)
  })

  it('si la API la rechaza, no guarda nada', async () => {
    api.mockRejectedValue(new Error('Correo o contraseña incorrectos.'))
    const auth = useAuthStore()
    await expect(auth.iniciarSesion('a@b.c', 'x')).rejects.toThrow()
    expect(auth.autenticado).toBe(false)
    expect(localStorage.getItem(CLAVE)).toBeNull()
  })
})

describe('cerrarSesion', () => {
  it('borra sesión, notificaciones y la caché de la API', async () => {
    const borrar = vi.fn().mockResolvedValue(true)
    vi.stubGlobal('caches', { delete: borrar })
    localStorage.setItem(CLAVE, JSON.stringify(sesion('admin')))
    const auth = useAuthStore()
    await auth.cerrarSesion()

    expect(auth.autenticado).toBe(false)
    expect(auth.usuario).toBeNull()
    expect(localStorage.getItem(CLAVE)).toBeNull()
    expect(limpiarNotificaciones).toHaveBeenCalledOnce()
    expect(borrar).toHaveBeenCalledWith('api')
    expect(cancelarPushAlCerrarSesion).not.toHaveBeenCalled() // el administrador no usa push
  })

  it('da de baja el push del alumno mientras el token sigue vigente', async () => {
    localStorage.setItem(CLAVE, JSON.stringify(sesion('alumno')))
    const auth = useAuthStore()
    let tokenAlCancelar
    cancelarPushAlCerrarSesion.mockImplementationOnce(async () => { tokenAlCancelar = auth.token })
    await auth.cerrarSesion()
    expect(tokenAlCancelar).toBe('jwt')
    expect(auth.token).toBeNull()
  })

  it('dos cierres simultáneos solo se procesan una vez', async () => {
    localStorage.setItem(CLAVE, JSON.stringify(sesion('alumno')))
    const auth = useAuthStore()
    await Promise.all([auth.cerrarSesion(), auth.cerrarSesion()])
    expect(cancelarPushAlCerrarSesion).toHaveBeenCalledOnce()
  })
})
