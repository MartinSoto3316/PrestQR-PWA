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
  { ruta: 'notificaciones', icono: 'campana', texto: 'Notificaciones' },
  { ruta: 'perfil', icono: 'usuario', texto: 'Perfil' },
]

const pestanas = computed(() => (auth.esAdmin ? pestanasAdmin : pestanasAlumno))

// Globo con las notificaciones no leídas del alumno. Se actualiza al abrir la app
// y cuando llega un push con la app abierta (el service worker avisa con postMessage).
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
      <span v-if="p.ruta === 'notificaciones'" class="icono-con-globo">
        <AppIcono :nombre="p.icono" />
        <span v-if="noLeidas > 0" class="globo" :aria-label="`${noLeidas} sin leer`">{{ noLeidas > 9 ? '9+' : noLeidas }}</span>
      </span>
      <AppIcono v-else :nombre="p.icono" />
      <span>{{ p.texto }}</span>
    </RouterLink>
  </nav>
</template>
