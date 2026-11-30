import { computed, ref } from 'vue'
import { api } from '@/services/api'

// Estado compartido: la barra inferior muestra el globo con las no leídas
// y la pantalla de notificaciones muestra la lista.
const notificaciones = ref([])
const cargando = ref(false)
const error = ref('')

async function cargar() {
  cargando.value = true
  error.value = ''
  try {
    notificaciones.value = await api('/notificaciones')
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

/** Al abrir la pantalla: se marcan como leídas en la API, pero se siguen resaltando hasta salir. */
async function marcarLeidas() {
  if (!notificaciones.value.some((n) => !n.leida)) return
  try {
    await api('/notificaciones/leidas', { method: 'PATCH' })
  } catch {
    // Sin conexión: se intentará la próxima vez que se abra la pantalla.
  }
}

function olvidarNuevas() {
  notificaciones.value = notificaciones.value.map((n) => ({ ...n, leida: true }))
}

/** Al cerrar sesión, para que el siguiente usuario no vea la lista anterior. */
export function limpiarNotificaciones() {
  notificaciones.value = []
  error.value = ''
}

export function useNotificaciones() {
  const noLeidas = computed(() => notificaciones.value.filter((n) => !n.leida).length)
  return { notificaciones, cargando, error, noLeidas, cargar, marcarLeidas, olvidarNuevas }
}
