import { useAuthStore } from '@/stores/auth'
import router from '@/router'

// En desarrollo es "/api" (Vite la reenvía); en producción viene de .env.production.
const API_URL = import.meta.env.VITE_API_URL ?? '/api'

export class ApiError extends Error {
  constructor(mensaje, status) {
    super(mensaje)
    this.status = status
  }
}

/**
 * Llama a la API agregando el token JWT y convierte los errores (ProblemDetails) en ApiError
 * con el mensaje en español que manda el backend.
 *   api('/equipos')
 *   api('/auth/login', { method: 'POST', body: { email, password } })
 *   api('/equipos/5/foto', { method: 'PUT', body: formData })   // multipart: el navegador pone el Content-Type
 *   api('/equipos/5/foto?v=...', { formato: 'blob' })            // imágenes: devuelve un Blob
 */
export async function api(ruta, { method = 'GET', body, formato = 'json' } = {}) {
  const auth = useAuthStore()
  const headers = {}
  const esFormulario = body instanceof FormData
  if (body !== undefined && !esFormulario) headers['Content-Type'] = 'application/json'
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`

  let respuesta
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers,
      body: body === undefined ? undefined : esFormulario ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(mensajeSinRespuesta(), 0)
  }

  if (!respuesta.ok) {
    const mensaje = await mensajeDeError(respuesta)

    // Token vencido o inválido: se cierra la sesión y se vuelve al login.
    if (respuesta.status === 401 && auth.token) {
      await auth.cerrarSesion()
      router.replace({ name: 'login' })
    }
    throw new ApiError(mensaje, respuesta.status)
  }

  if (respuesta.status === 204) return null
  return formato === 'blob' ? respuesta.blob() : respuesta.json()
}

// Si el backend manda un mensaje propio (detail o error de validación), se muestra tal cual:
// ya viene en español y explica qué pasó. Si no manda nada (ruta inexistente, servidor caído,
// error del proxy…), se usa un mensaje genérico entendible en lugar del código HTTP.
async function mensajeDeError(respuesta) {
  try {
    const problema = await respuesta.json()
    // Errores de validación de ASP.NET: { errors: { Campo: ["mensaje"] } }
    const primerError = problema.errors && Object.values(problema.errors).flat()[0]
    if (problema.detail ?? primerError) return problema.detail ?? primerError
  } catch {
    // La respuesta no traía JSON: se usa el mensaje genérico.
  }
  console.warn(`API ${respuesta.url} respondió ${respuesta.status} sin mensaje`)
  return mensajeGenerico(respuesta.status)
}

// La petición no obtuvo respuesta. Sin palabras técnicas ("API", "servidor"): el usuario solo necesita
// saber si es su internet o si debe intentar más tarde.
//   - Sin internet: lo ya consultado se muestra desde la caché; si llegó aquí es porque esa
//     información todavía no estaba guardada en el celular.
//   - Con internet: el sistema no respondió (por ejemplo, Render tarda en despertar tras estar inactivo).
export function mensajeSinRespuesta() {
  return navigator.onLine
    ? 'No se pudo conectar con PrestQR. Revisa tu internet e intenta de nuevo en un momento.'
    : 'Sin conexión a internet. Esta información todavía no está guardada en el celular; ábrela cuando tengas conexión.'
}

function mensajeGenerico(status) {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  if (status === 403) return 'No tienes permiso para ver esta información.'
  if (status === 404) return 'Esta sección no está disponible por ahora. Intenta más tarde.'
  if (status >= 500) return 'Hubo un error en el sistema. Intenta de nuevo en unos minutos.'
  return 'No se pudo completar la acción. Intenta de nuevo.'
}
