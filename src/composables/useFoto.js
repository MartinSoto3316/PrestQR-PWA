import { api } from '@/services/api'

// Las fotos se piden con el token (las de alumnos son datos personales y no tienen URL pública),
// así que no basta con <img src="...">: se descargan como Blob y se muestran con una URL local (blob:).
// Se guardan en memoria por URL para que una lista no vuelva a pedir la misma miniatura al regresar a ella.
const cache = new Map() // url → Promise<string blob:>

/**
 * URL de la API para una foto. La versión (fecha de la foto) va en ?v=: al cambiar la foto cambia la URL,
 * y ni esta caché, ni la del navegador, ni la del service worker muestran la anterior.
 */
export function urlFoto(ruta, version, miniatura = false) {
  if (!ruta || !version) return null
  return `${ruta}?v=${encodeURIComponent(version)}${miniatura ? '&miniatura=true' : ''}`
}

export function cargarFoto(url) {
  if (!cache.has(url)) {
    const promesa = api(url, { formato: 'blob' }).then((blob) => URL.createObjectURL(blob))
    // Si falla (sin conexión, 404), no se guarda: el siguiente intento vuelve a pedirla.
    promesa.catch(() => cache.delete(url))
    cache.set(url, promesa)
  }
  return cache.get(url)
}

/** Recién subida: se usa el Blob local en vez de volver a descargar lo que se acaba de enviar. */
export function precargarFoto(url, blob) {
  if (url && blob) cache.set(url, Promise.resolve(URL.createObjectURL(blob)))
}

/** Al cerrar sesión: el siguiente usuario del celular no debe ver fotos del anterior. */
export function limpiarFotos() {
  for (const promesa of cache.values()) {
    promesa.then((url) => URL.revokeObjectURL(url), () => {})
  }
  cache.clear()
}
