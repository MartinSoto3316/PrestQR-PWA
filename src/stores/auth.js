import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/services/api'
import { cancelarPushAlCerrarSesion } from '@/composables/usePush'
import { limpiarNotificaciones } from '@/composables/useNotificaciones'

const CLAVE = 'prestqr.sesion'

/**
 * Sesión del usuario: token JWT, fecha de expiración y datos (rol, nombre, alumnoId).
 * Se guarda en localStorage para que la sesión sobreviva al cerrar la app.
 */
export const useAuthStore = defineStore('auth', () => {
  const guardada = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')

  const token = ref(guardada?.token ?? null)
  const expiraEn = ref(guardada?.expiraEn ?? null)
  const usuario = ref(guardada?.usuario ?? null)

  const autenticado = computed(() => Boolean(token.value) && new Date(expiraEn.value) > new Date())
  const rol = computed(() => usuario.value?.rol ?? null)
  const esAdmin = computed(() => rol.value === 'admin')

  async function iniciarSesion(email, password) {
    const respuesta = await api('/auth/login', { method: 'POST', body: { email, password } })
    token.value = respuesta.token
    expiraEn.value = respuesta.expiraEn
    usuario.value = respuesta.usuario
    localStorage.setItem(CLAVE, JSON.stringify(respuesta))
  }

  // Evita que un 401 durante el cierre de sesión (token vencido) vuelva a llamar a cerrarSesion.
  let cerrando = false

  async function cerrarSesion() {
    if (cerrando) return
    cerrando = true
    try {
      // Antes de borrar el token: este celular deja de recibir los avisos del alumno.
      if (rol.value === 'alumno' && token.value) {
        await cancelarPushAlCerrarSesion((endpoint) =>
          api('/notificaciones/suscripcion', { method: 'DELETE', body: { endpoint } }))
      }
      token.value = null
      expiraEn.value = null
      usuario.value = null
      localStorage.removeItem(CLAVE)
      limpiarNotificaciones()
      // Borra las respuestas de la API guardadas para que el siguiente usuario no vea datos ajenos.
      if ('caches' in window) await caches.delete('api')
    } finally {
      cerrando = false
    }
  }

  return { token, expiraEn, usuario, autenticado, rol, esAdmin, iniciarSesion, cerrarSesion }
})
