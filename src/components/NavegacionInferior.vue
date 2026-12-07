<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNotificaciones } from '@/composables/useNotificaciones'
import AppIcono from './AppIcono.vue'

const auth = useAuthStore()
const route = useRoute()
const { noLeidas, cargar } = useNotificaciones()

const pestanasAdmin = [
  { ruta: 'dashboard', icono: 'dashboard', texto: 'Inicio' },
  { ruta: 'escanear', icono: 'qr', texto: 'Escanear' },
  { ruta: 'equipos', icono: 'equipo', texto: 'Equipos' },
  { ruta: 'prestamos', icono: 'lista', texto: 'Préstamos' },
  { ruta: 'alumnos', icono: 'alumnos', texto: 'Alumnos' },
]

const pestanasAlumno = [
  { ruta: 'mis-prestamos', icono: 'lista', texto: 'Mis préstamos' },
  { ruta: 'catalogo', icono: 'equipo', texto: 'Equipos' },
  { ruta: 'notificaciones', icono: 'campana', texto: 'Notificaciones' },
  { ruta: 'ayuda', icono: 'ayuda', texto: 'Ayuda' }, 
  { ruta: 'perfil', icono: 'usuario', texto: 'Perfil' },
]

const pestanas = computed(() => (auth.esAdmin ? pestanasAdmin : pestanasAlumno))

// Globo con las notificaciones no leídas del alumno...
function alRecibirMensaje(evento) {
  if (evento.data?.tipo === 'notificacion') cargar()
}

onMounted(() => {
  if (auth.esAdmin) return
  cargar()
  navigator.serviceWorker?.addEventListener('message', alRecibirMensaje)
})
onUnmounted(() => navigator.serviceWorker?.removeEventListener('message', alRecibirMensaje))
</script>

<template>
  <!-- En celular y tablet es la barra inferior; en computadora, el menú lateral (ver app.css) -->
  <nav class="navegacion">
    <div class="navegacion-marca">
      <span class="logo" aria-hidden="true"></span>
      <span>PrestQR</span>
    </div>
    <RouterLink
      v-for="p in pestanas"
      :key="p.ruta"
      :to="{ name: p.ruta }"
      :class="{ activo: route.meta.tab === p.ruta }"
    >
      <!-- Sticker para NOTIFICACIONES -->
      <span v-if="p.ruta === 'notificaciones'" class="icono-con-globo">
        <AppIcono :nombre="p.icono" />
        <span v-if="noLeidas > 0" class="globo" :aria-label="`${noLeidas} sin leer`">{{ noLeidas > 9 ? '9+' : noLeidas }}</span>
      </span>
      
      <!-- Sticker para AYUDA -->
      <span v-else-if="p.ruta === 'ayuda'" class="icono-con-globo">
        <AppIcono :nombre="p.icono" />
        <span class="globo globo-ayuda" aria-label="Soporte">?</span>
      </span>
      
      <!-- Para las demás pestañas -->
      <AppIcono v-else :nombre="p.icono" />
      
      <span>{{ p.texto }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
/* El "?" de Ayuda no es un aviso pendiente: no usa el rojo de las notificaciones sin leer. */
.globo-ayuda{
    background-color: var(--acento-fondo);
    color: inherit;
}
</style>
