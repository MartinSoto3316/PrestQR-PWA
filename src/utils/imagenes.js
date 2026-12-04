// Reduce y comprime una foto en el celular antes de subirla.
// Una foto de cámara pesa 3–6 MB; después de esto la foto queda en unos 50–120 KB y la miniatura en unos 5–10 KB.
// Así caben miles de fotos en el plan gratis de Neon y la subida es rápida con datos móviles.

const LADO_FOTO = 800       // detalle del equipo / perfil
const LADO_MINIATURA = 160  // listas y avatares
// Mismos límites que la API (FotoService): si se pasan, se vuelve a comprimir con menos calidad.
const MAX_FOTO = 1024 * 1024
const MAX_MINIATURA = 256 * 1024

let formatoCache = null

/** WebP pesa menos que JPEG; Safari viejo no sabe generarlo y entonces se usa JPEG. */
function formatoSalida() {
  if (!formatoCache) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    formatoCache = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'
  }
  return formatoCache
}

function aBlob(canvas, tipo, calidad) {
  return new Promise((resolver, rechazar) =>
    canvas.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error('No se pudo procesar la imagen.'))), tipo, calidad))
}

async function redimensionar(imagen, ladoMaximo, tipo, maxBytes) {
  const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(imagen.width * escala)
  canvas.height = Math.round(imagen.height * escala)

  const ctx = canvas.getContext('2d')
  // JPEG no tiene transparencia: sin fondo, un PNG transparente quedaría negro.
  if (tipo === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height)

  for (const calidad of [0.8, 0.65, 0.5, 0.35]) {
    const blob = await aBlob(canvas, tipo, calidad)
    if (blob.size <= maxBytes) return blob
  }
  throw new Error('La imagen es demasiado pesada aun después de comprimirla.')
}

/**
 * Convierte el archivo elegido (cámara o galería) en { foto, miniatura }, ambos Blob del mismo formato.
 * Respeta la orientación EXIF: una foto tomada con el celular vertical no queda acostada.
 */
export async function prepararFoto(archivo) {
  if (!archivo?.type?.startsWith('image/')) {
    throw new Error('El archivo elegido no es una imagen.')
  }

  let imagen
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No se pudo leer la imagen. Prueba con una foto JPEG, PNG o WebP.')
  }

  try {
    const tipo = formatoSalida()
    const foto = await redimensionar(imagen, LADO_FOTO, tipo, MAX_FOTO)
    const miniatura = await redimensionar(imagen, LADO_MINIATURA, tipo, MAX_MINIATURA)
    return { foto, miniatura }
  } finally {
    imagen.close?.()
  }
}

/** FormData que esperan los endpoints PUT .../foto de la API. */
export function formularioFoto({ foto, miniatura }) {
  const extension = foto.type === 'image/webp' ? 'webp' : 'jpg'
  const datos = new FormData()
  datos.append('foto', foto, `foto.${extension}`)
  datos.append('miniatura', miniatura, `miniatura.${extension}`)
  return datos
}
