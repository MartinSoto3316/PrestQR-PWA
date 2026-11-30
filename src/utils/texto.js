/** Iniciales para el avatar: "Rodrigo Pérez López" → "RP". */
export function iniciales(nombre = '') {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

/** Compara sin importar mayúsculas ni acentos: "jose" encuentra "José". */
export function normalizar(texto = '') {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
