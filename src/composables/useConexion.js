import { onMounted, onUnmounted, ref } from 'vue'

/**
 * Indica si hay conexión a internet. Sirve para desactivar las acciones que escriben en la API:
 * sin red solo se permite la devolución, que se guarda y se envía después (D-A6).
 */
export function useConexion() {
  const enLinea = ref(navigator.onLine)
  const actualizar = () => (enLinea.value = navigator.onLine)

  onMounted(() => {
    window.addEventListener('online', actualizar)
    window.addEventListener('offline', actualizar)
  })
  onUnmounted(() => {
    window.removeEventListener('online', actualizar)
    window.removeEventListener('offline', actualizar)
  })

  return { enLinea }
}
