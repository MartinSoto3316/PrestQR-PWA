<script setup>
// Avatar redondo: la foto de perfil si existe; si no, las iniciales (como antes).
import { iniciales } from '@/utils/texto'
import FotoApi from './FotoApi.vue'

defineProps({
  nombre: { type: String, default: '' },
  ruta: { type: String, default: null },     // '/auth/foto' o '/alumnos/3/foto'
  version: { type: String, default: null },  // fotoActualizadaEn
  grande: { type: Boolean, default: false },
})
</script>

<template>
  <span class="avatar avatar-foto" :class="{ 'avatar-grande': grande }" aria-hidden="true">
    <FotoApi :ruta="ruta" :version="version" :miniatura="!grande">{{ iniciales(nombre) }}</FotoApi>
  </span>
</template>

<style scoped>
.avatar-foto {
  overflow: hidden;
}
</style>
