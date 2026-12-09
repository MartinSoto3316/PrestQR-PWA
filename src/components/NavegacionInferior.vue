<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useNotificaciones } from '@/composables/useNotificaciones'
import { iniciales } from '@/utils/texto'
import AppIcono from './AppIcono.vue'
import FotoApi from './FotoApi.vue'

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

    <!-- Usuario conectado, al pie del menú lateral (solo en computadora; en celular no cabe en la barra
         y ya está en Perfil). Lleva a su perfil. -->
    <RouterLink
      v-if="auth.usuario"
      :to="{ name: 'perfil' }"
      class="navegacion-usuario"
      :title="`Conectado como ${auth.usuario.nombre} (${auth.usuario.email})`"
    >
      <span class="navegacion-avatar" aria-hidden="true">
        <FotoApi ruta="/auth/foto" :version="auth.usuario.fotoActualizadaEn ?? null" miniatura>
          {{ iniciales(auth.usuario.nombre) }}
        </FotoApi>
      </span>
      <span class="navegacion-usuario-texto">
        <strong class="texto-cortado">{{ auth.usuario.nombre }}</strong>
        <small>{{ auth.esAdmin ? 'Administrador' : 'Alumno' }}</small>
        <small class="texto-cortado">{{ auth.usuario.email }}</small>
      </span>
    </RouterLink>
  </nav>
</template>

<style scoped>
/* En celular y tablet la tarjeta del usuario no se muestra (la barra inferior solo lleva pestañas). */
.navegacion .navegacion-usuario{
    display: none;
}
@media (min-width: 1024px){
    .navegacion a.navegacion-usuario{
        display: flex;
        align-items: center;
        gap: 10px;
        /* Pegada al fondo y a los lados del menú: compensa su relleno (20px arriba/abajo, 12px a los lados). */
        margin: auto -12px -20px;
        padding: 16px 24px 20px;
        border-radius: 0;
        background-color: #ffffff;
        color: var(--texto);
    }
    .navegacion a.navegacion-usuario:hover{
        background-color: #ffffff;
        color: var(--texto);
    }
    .navegacion a.navegacion-usuario:focus-visible{
        outline: 3px solid var(--acento);
        outline-offset: -4px;
    }
    .navegacion a.navegacion-usuario:hover strong{
        text-decoration: underline;
    }
}
.navegacion-avatar{
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: 50%;
    background-color: var(--acento-fondo);
    color: var(--acento);
    font-size: 14px;
    font-weight: 700;
}
.navegacion-avatar :deep(.foto-api){
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.navegacion-usuario-texto{
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
}
.navegacion-usuario-texto strong{
    font-size: 14px;
}
.navegacion-usuario-texto small{
    font-size: 12px;
    color: var(--texto-suave);
}
/* El "?" de Ayuda no es un aviso pendiente: no usa el rojo de las notificaciones sin leer. */
.globo-ayuda{
    background-color: var(--acento-fondo);
    color: inherit;
}
</style>
