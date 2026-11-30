import { computed, ref } from 'vue'
import { api } from '@/services/api'

/**
 * Notificaciones push del alumno (Web Push con claves VAPID).
 * El celular se suscribe con la clave pública de la API y le manda la suscripción;
 * la API envía los avisos y el service worker (src/sw.js) los muestra.
 *
 * Estados posibles:
 *   'cargando'      revisando permisos y suscripción
 *   'no-soportado'  el navegador no tiene push (o la app corre en `npm run dev`, sin service worker)
 *   'instalar-ios'  iPhone: el push solo funciona con la app instalada en la pantalla de inicio
 *   'sin-servidor'  la API no tiene claves VAPID configuradas
 *   'bloqueado'     el usuario negó el permiso (solo se cambia desde los ajustes del navegador)
 *   'inactivo'      se puede activar
 *   'activo'        este celular recibe notificaciones
 */
const estado = ref('cargando')
const ocupado = ref(false)

const esIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalada = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

function navegadorSoportaPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

// En desarrollo (npm run dev) no hay service worker; serviceWorker.ready nunca se resolvería.
async function obtenerRegistro() {
  if (!('serviceWorker' in navigator)) return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

async function obtenerSuscripcion() {
  const registro = await obtenerRegistro()
  return registro ? registro.pushManager.getSubscription() : null
}

// La clave VAPID viene en base64url; pushManager.subscribe la necesita en bytes.
function claveABytes(base64url) {
  const relleno = '='.repeat((4 - (base64url.length % 4)) % 4)
  const base64 = (base64url + relleno).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

async function enviarSuscripcion(suscripcion) {
  await api('/notificaciones/suscripcion', { method: 'POST', body: suscripcion.toJSON() })
}

/** Revisa el estado actual. Si el celular ya estaba suscrito, vuelve a registrarlo en la API por si se perdió. */
async function revisar() {
  estado.value = 'cargando'
  if (esIos && !instalada) return (estado.value = 'instalar-ios')
  if (!navegadorSoportaPush() || !(await obtenerRegistro())) return (estado.value = 'no-soportado')
  if (Notification.permission === 'denied') return (estado.value = 'bloqueado')

  try {
    const { clavePublica } = await api('/notificaciones/clave-publica')
    if (!clavePublica) return (estado.value = 'sin-servidor')
  } catch {
    // Sin conexión: se muestra el estado local del celular.
  }

  const suscripcion = await obtenerSuscripcion()
  if (suscripcion && Notification.permission === 'granted') {
    estado.value = 'activo'
    enviarSuscripcion(suscripcion).catch(() => {})
  } else {
    estado.value = 'inactivo'
  }
}

/** Pide permiso y suscribe el celular. Debe llamarse desde un toque del usuario (requisito de iPhone). */
async function activar() {
  ocupado.value = true
  try {
    const permiso = await Notification.requestPermission()
    if (permiso !== 'granted') {
      estado.value = permiso === 'denied' ? 'bloqueado' : 'inactivo'
      throw new Error(permiso === 'denied'
        ? 'Bloqueaste las notificaciones. Actívalas en los ajustes del navegador para esta app.'
        : 'No se concedió el permiso de notificaciones.')
    }

    const { clavePublica } = await api('/notificaciones/clave-publica')
    if (!clavePublica) {
      estado.value = 'sin-servidor'
      throw new Error('El servidor todavía no tiene las notificaciones configuradas.')
    }

    const registro = await obtenerRegistro()
    const opciones = { userVisibleOnly: true, applicationServerKey: claveABytes(clavePublica) }
    let suscripcion
    try {
      suscripcion = await registro.pushManager.subscribe(opciones)
    } catch {
      // Suscripción vieja con otra clave VAPID: se borra y se crea de nuevo.
      await (await registro.pushManager.getSubscription())?.unsubscribe()
      suscripcion = await registro.pushManager.subscribe(opciones)
    }

    await enviarSuscripcion(suscripcion)
    estado.value = 'activo'
  } finally {
    ocupado.value = false
  }
}

/** Da de baja este celular en la API y en el navegador. */
async function desactivar() {
  ocupado.value = true
  try {
    const suscripcion = await obtenerSuscripcion()
    if (suscripcion) {
      await api('/notificaciones/suscripcion', { method: 'DELETE', body: { endpoint: suscripcion.endpoint } })
        .catch(() => {}) // si la API no responde, el navegador igual deja de recibir (la API la borra al recibir 410)
      await suscripcion.unsubscribe()
    }
    estado.value = 'inactivo'
  } finally {
    ocupado.value = false
  }
}

/**
 * Al cerrar sesión: el siguiente usuario de este celular no debe recibir avisos ajenos.
 * Recibe una función para avisar a la API con el token que todavía está vigente.
 */
export async function cancelarPushAlCerrarSesion(avisarApi) {
  try {
    const suscripcion = await obtenerSuscripcion()
    if (!suscripcion) return
    // Máximo 3 s: si la API está dormida (Render gratis), no se hace esperar al usuario.
    const espera = new Promise((resolver) => setTimeout(resolver, 3000))
    await Promise.race([avisarApi(suscripcion.endpoint).catch(() => {}), espera])
    await suscripcion.unsubscribe()
  } catch {
    // Nunca impide cerrar sesión.
  } finally {
    estado.value = 'cargando'
  }
}

export function usePush() {
  const activo = computed(() => estado.value === 'activo')
  return { estado, ocupado, activo, revisar, activar, desactivar }
}
