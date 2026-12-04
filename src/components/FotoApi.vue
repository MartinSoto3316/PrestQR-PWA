<script setup>
// Muestra una foto de la API (equipo o perfil). Mientras carga, si no hay foto o si falla,
// muestra el contenido del slot (iniciales, un ícono…).
import { ref, watch } from 'vue'
import { cargarFoto, urlFoto } from '@/composables/useFoto'

const props = defineProps({
  ruta: { type: String, default: null },       // p. ej. '/equipos/5/foto'
  version: { type: String, default: null },    // fotoActualizadaEn; null = no tiene foto
  miniatura: { type: Boolean, default: false },
  alt: { type: String, default: '' },
})

const src = ref(null)

watch(() => urlFoto(props.ruta, props.version, props.miniatura), async (url) => {
  src.value = null
  if (!url) return
  try {
    const local = await cargarFoto(url)
    // Si mientras cargaba cambió la foto o la ruta, se descarta esta respuesta.
    if (url === urlFoto(props.ruta, props.version, props.miniatura)) src.value = local
  } catch {
    // Sin conexión o la foto ya no existe: se queda el slot.
  }
}, { immediate: true })
</script>

<template>
  <img v-if="src" :src="src" :alt="alt" class="foto-api" draggable="false">
  <slot v-else />
</template>

<style scoped>
.foto-api {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
</style>
