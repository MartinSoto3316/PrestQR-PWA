<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import NavegacionInferior from '@/components/NavegacionInferior.vue'
import AvisoToast from '@/components/AvisoToast.vue'
import { useAuthStore } from '@/stores/auth'
import {
  cargarDevolucionesPendientes, descartarRechazo, sincronizarDevoluciones, useDevolucionesPendientes,
} from '@/composables/useDevolucionesPendientes'

const route = useRoute()
const auth = useAuthStore()
const { pendientes, rechazadas, sincronizando } = useDevolucionesPendientes()

const enLinea = ref(navigator.onLine)
const actualizarConexion = () => {
  enLinea.value = navigator.onLine
  if (enLinea.value) sincronizarDevoluciones()
}
const alVolverALaApp = () => {
  if (document.visibilityState === 'visible') sincronizarDevoluciones()
}

// Reintento periódico: el evento "online" no avisa cuando la red vuelve a funcionar
// sin haberse caído del todo (por ejemplo, la API tardó en despertar).
const REINTENTO_MS = 30_000
let reintento

onMounted(() => {
  window.addEventListener('online', actualizarConexion)
  window.addEventListener('offline', actualizarConexion)
  document.addEventListener('visibilitychange', alVolverALaApp)
  cargarDevolucionesPendientes()
  sincronizarDevoluciones()
  reintento = setInterval(() => {
    if (pendientes.value.length) sincronizarDevoluciones()
  }, REINTENTO_MS)
})
onUnmounted(() => {
  window.removeEventListener('online', actualizarConexion)
  window.removeEventListener('offline', actualizarConexion)
  document.removeEventListener('visibilitychange', alVolverALaApp)
  clearInterval(reintento)
})

// Al iniciar sesión un administrador, se envía lo que haya quedado guardado.
watch(() => auth.token, (token) => token && sincronizarDevoluciones())

// El login no lleva barra inferior; las demás pantallas sí (según el rol).
const conNavegacion = computed(() => !route.meta.publica && route.name !== undefined)

const textoPendientes = computed(() => {
  if (sincronizando.value) return 'Enviando devoluciones guardadas…'
  const n = pendientes.value.length
  return `${n} ${n === 1 ? 'devolución guardada' : 'devoluciones guardadas'} sin enviar. Se enviarán al volver la conexión.`
})
</script>

<template>
  <div class="app" :class="{ 'con-menu': conNavegacion }">
    <!-- Arriba de la pantalla, para que se vea en cualquier vista del administrador. -->
    <div v-if="auth.esAdmin && (pendientes.length || rechazadas.length)" class="avisos-sincronizacion">
      <div v-if="pendientes.length" class="aviso-pendientes" role="status">{{ textoPendientes }}</div>
      <div v-for="d in rechazadas" :key="d.prestamoId" class="aviso-rechazo" role="alert">
        <span>
          <strong>No se pudo registrar la devolución de {{ d.equipoNombre }}</strong> ({{ d.alumnoNombre }}): {{ d.rechazo }}
        </span>
        <button type="button" class="boton-transparente" @click="descartarRechazo(d.prestamoId)">Entendido</button>
      </div>
    </div>

    <RouterView />
    <NavegacionInferior v-if="conNavegacion" />

    <div v-if="!enLinea" class="sin-conexion">
      Sin conexión a internet. Se muestra la última información guardada.
    </div>
    <AvisoToast />
  </div>
</template>
