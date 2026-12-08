import { computed, ref } from 'vue'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { hoyHermosillo } from '@/utils/fechas'

/**
 * Devoluciones sin conexión (D-A6). Es la ÚNICA escritura que la app acepta sin red:
 *   - Quien devuelve tiene el equipo en la mano, así que el préstamo activo existe: el servidor casi nunca la rechaza.
 *   - Si se envía dos veces, la segunda responde 409 ("ya fue devuelto") y el resultado es el mismo: se da por enviada.
 *   - Se guarda la hora real de la entrega, así un equipo devuelto a tiempo no queda vencido por sincronizar tarde.
 * Los préstamos siguen necesitando conexión (podrían prestar dos veces el mismo equipo).
 *
 * Se guardan en localStorage (la cola es pequeña y la envía la app, no el service worker):
 *   - la cola de devoluciones pendientes; NO se borra al cerrar sesión: la envía el siguiente administrador que entre.
 *   - una copia de los préstamos activos, para encontrar el préstamo al escanear sin red; sí se borra al cerrar sesión.
 */
const CLAVE_COLA = 'prestqr.devolucionesPendientes'
const CLAVE_ACTIVOS = 'prestqr.prestamosActivos'

// Estado compartido por toda la app.
// Cada elemento: { prestamoId, fechaDevolucion, equipoNombre, equipoCodigoQr, alumnoNombre, rechazo }
// rechazo = null mientras espera; con texto si el servidor no la aceptó (el administrador debe revisarla).
const cola = ref([])
const sincronizando = ref(false)

function leer(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? '[]')
  } catch {
    return []
  }
}

const guardarCola = () => localStorage.setItem(CLAVE_COLA, JSON.stringify(cola.value))
const mismoCodigo = (a, b) => a?.toUpperCase() === b?.toUpperCase()

/** Vuelve a leer la cola guardada (al abrir la app). */
export function cargarDevolucionesPendientes() {
  cola.value = leer(CLAVE_COLA)
}

// ---------- Copia local de los préstamos activos ----------

function guardarActivos(lista) {
  // Solo lo que se muestra al confirmar una devolución.
  const minimos = lista.map((p) => ({
    id: p.id, equipoId: p.equipoId, equipoCodigoQr: p.equipoCodigoQr, equipoNombre: p.equipoNombre,
    alumnoNombre: p.alumnoNombre, alumnoMatricula: p.alumnoMatricula,
    fechaPrestamo: p.fechaPrestamo, fechaLimite: p.fechaLimite, observaciones: p.observaciones,
  }))
  localStorage.setItem(CLAVE_ACTIVOS, JSON.stringify(minimos))
}

/** Descarga los préstamos activos para poder devolver sin red. Si falla, se queda la copia anterior. */
export async function actualizarPrestamosActivos() {
  if (!navigator.onLine || !useAuthStore().esAdmin) return
  try {
    guardarActivos(await api('/prestamos?estado=activo'))
  } catch {
    // Sin red o error del servidor: no es grave, se intenta la próxima vez.
  }
}

/** Un préstamo recién registrado en este celular también se guarda (por si después se devuelve sin red). */
export function agregarPrestamoActivo(prestamo) {
  if (!prestamo?.id || !prestamo.equipoCodigoQr) return
  guardarActivos([...leer(CLAVE_ACTIVOS).filter((p) => p.id !== prestamo.id), prestamo])
}

function quitarPrestamoActivo(prestamoId) {
  guardarActivos(leer(CLAVE_ACTIVOS).filter((p) => p.id !== prestamoId))
}

export function limpiarPrestamosActivos() {
  localStorage.removeItem(CLAVE_ACTIVOS)
}

/**
 * Busca un equipo en la copia local, con la misma forma que GET /equipos/qr/{codigo}.
 * Devuelve null si el equipo no aparece como prestado.
 */
export function buscarPrestamoGuardado(codigo) {
  const p = leer(CLAVE_ACTIVOS).find((x) => mismoCodigo(x.equipoCodigoQr, codigo))
  if (!p) return null
  return {
    equipo: { id: p.equipoId, codigoQr: p.equipoCodigoQr, nombre: p.equipoNombre, estado: 'prestado' },
    // "vencido" se recalcula: la copia pudo guardarse hace días.
    prestamoActivo: { ...p, vencido: p.fechaLimite < hoyHermosillo() },
    accionPermitida: 'devolver',
    sinConexion: true,
  }
}

// ---------- Cola de devoluciones ----------

/** La devolución en espera de un préstamo (o de un equipo, por su código), si la hay. No incluye las rechazadas. */
export function devolucionPendiente({ prestamoId, codigo }) {
  return cola.value.find((d) => !d.rechazo && ((prestamoId != null && d.prestamoId === prestamoId) ||
    (codigo != null && mismoCodigo(d.equipoCodigoQr, codigo)))) ?? null
}

function encolar(prestamo) {
  if (cola.value.some((d) => d.prestamoId === prestamo.id)) return
  cola.value = [...cola.value, {
    prestamoId: prestamo.id,
    fechaDevolucion: new Date().toISOString(),
    equipoNombre: prestamo.equipoNombre ?? '',
    equipoCodigoQr: prestamo.equipoCodigoQr ?? '',
    alumnoNombre: prestamo.alumnoNombre ?? '',
    rechazo: null,
  }]
  guardarCola()
}

/**
 * Registra una devolución. Con red se envía como siempre; sin red (o si la petición no llega)
 * se guarda en la cola. Devuelve { enCola: true } si quedó guardada para después.
 * Los errores del servidor (409, 404…) se lanzan igual que antes para mostrarlos en pantalla.
 */
export async function registrarDevolucion(prestamo) {
  if (!navigator.onLine) {
    encolar(prestamo)
    return { enCola: true }
  }
  try {
    await api(`/prestamos/${prestamo.id}/devolucion`, { method: 'POST' })
  } catch (e) {
    // status 0: la petición no llegó al servidor (mala señal aunque el celular diga que hay red).
    if (e.status !== 0) throw e
    encolar(prestamo)
    return { enCola: true }
  }
  quitarPrestamoActivo(prestamo.id)
  return { enCola: false }
}

function quitarDeCola(prestamoId) {
  cola.value = cola.value.filter((d) => d.prestamoId !== prestamoId)
  guardarCola()
}

/** El administrador ya revisó una devolución rechazada: se quita de la lista. */
export function descartarRechazo(prestamoId) {
  quitarDeCola(prestamoId)
}

/**
 * Envía las devoluciones pendientes, una por una y en el orden en que se hicieron.
 * Se llama al abrir la app, al volver la red, al iniciar sesión y cada cierto tiempo mientras haya pendientes.
 */
export async function sincronizarDevoluciones() {
  const auth = useAuthStore()
  if (sincronizando.value || !navigator.onLine || !auth.autenticado || !auth.esAdmin) return
  if (!cola.value.some((d) => !d.rechazo)) return

  sincronizando.value = true
  let enviadas = 0
  try {
    for (const d of cola.value.filter((x) => !x.rechazo)) {
      try {
        await api(`/prestamos/${d.prestamoId}/devolucion`, {
          method: 'POST',
          body: { fechaDevolucion: d.fechaDevolucion },
        })
        quitarDeCola(d.prestamoId)
        quitarPrestamoActivo(d.prestamoId)
        enviadas++
      } catch (e) {
        if (e.status === 409) {
          // "Ya fue devuelto": otro celular (o un envío anterior cuya respuesta se perdió) ya la registró.
          quitarDeCola(d.prestamoId)
          quitarPrestamoActivo(d.prestamoId)
          enviadas++
        } else if (e.status === 0 || e.status === 401 || e.status >= 500) {
          // Sin red, sesión vencida o servidor caído: se reintenta después, sin perder nada.
          break
        } else {
          // 400 / 403 / 404: el servidor no la acepta. Se deja a la vista para que el administrador la revise.
          cola.value = cola.value.map((x) => (x.prestamoId === d.prestamoId ? { ...x, rechazo: e.message } : x))
          guardarCola()
        }
      }
    }
  } finally {
    sincronizando.value = false
  }

  if (enviadas > 0) {
    useToast().mostrarToast(enviadas === 1 ? 'Devolución sincronizada' : `${enviadas} devoluciones sincronizadas`)
    await actualizarPrestamosActivos()
  }
}

export function useDevolucionesPendientes() {
  return {
    pendientes: computed(() => cola.value.filter((d) => !d.rechazo)),
    rechazadas: computed(() => cola.value.filter((d) => d.rechazo)),
    sincronizando,
  }
}
