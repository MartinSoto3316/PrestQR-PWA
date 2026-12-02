// src/utils/fechas.js
// Utilidades de fechas. La zona horaria del negocio es America/Hermosillo (D-A10).
const ZONA = 'America/Hermosillo'

const formatoFecha = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: ZONA })
const formatoFechaHora = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONA,
})

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/

/** Fecha de hoy en Hermosillo como 'YYYY-MM-DD', aunque el celular tenga otra zona horaria. */
export function hoyHermosillo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date())
}

/** Suma n días a una fecha 'YYYY-MM-DD' y devuelve otra 'YYYY-MM-DD'. */
export function sumarDias(fecha, n) {
  const [a, m, d] = fecha.split('-').map(Number)
  const resultado = new Date(Date.UTC(a, m - 1, d + n))
  return resultado.toISOString().slice(0, 10)
}

/** Días de diferencia entre dos fechas 'YYYY-MM-DD' (positivo si hasta es posterior a desde). */
export function diasEntre(desde, hasta) {
  const aUtc = (f) => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) }
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86_400_000)
}

/**
 * 'dd/mm/aaaa'. Acepta 'YYYY-MM-DD' (fechaLimite, sin hora: se lee tal cual para no correr un día)
 * o una fecha con hora (fechaPrestamo, fechaDevolucion), que se convierte a hora de Hermosillo.
 */
export function formatearFecha(valor) {
  if (!valor) return ''
  return SOLO_FECHA.test(valor) ? valor.split('-').reverse().join('/') : formatoFecha.format(new Date(valor))
}

/** 'dd/mm/aaaa, hh:mm' en hora de Hermosillo. */
export function formatearFechaHora(valor) {
  if (!valor) return ''
  return SOLO_FECHA.test(valor) ? formatearFecha(valor) : formatoFechaHora.format(new Date(valor))
}