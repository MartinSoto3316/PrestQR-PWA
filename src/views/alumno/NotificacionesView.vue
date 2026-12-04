<script setup>
import { onMounted, onUnmounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useNotificaciones } from '@/composables/useNotificaciones'
import { usePush } from '@/composables/usePush'
import { formatearFechaHora } from '@/utils/fechas'
import AppIcono from '@/components/AppIcono.vue'
import ControlNotificaciones from '@/components/ControlNotificaciones.vue'

const { notificaciones, cargando, error, cargar, marcarLeidas, olvidarNuevas } = useNotificaciones()
const { estado } = usePush()

// "Hace 5 min", "Hace 3 h" o la fecha completa si es de hace más de un día.
function cuando(valor) {
  const minutos = Math.round((Date.now() - new Date(valor)) / 60_000)
  if (minutos < 1) return 'Ahora'
  if (minutos < 60) return `Hace ${minutos} min`
  if (minutos < 24 * 60) return `Hace ${Math.round(minutos / 60)} h`
  return formatearFechaHora(valor)
}

async function actualizar() {
  await cargar()
  await marcarLeidas()
}

onMounted(() => {
  actualizar()
  window.addEventListener('online', actualizar)
})
// Las nuevas se resaltan mientras la pantalla está abierta; al salir ya cuentan como leídas.
onUnmounted(() => {
  window.removeEventListener('online', actualizar)
  olvidarNuevas()
})
</script>

<template>
  <section class="pantalla pantalla-angosta">
    <header class="barra">
      <h1><AppIcono nombre="campana" /> Notificaciones</h1>
    </header>

    <!-- Mientras no estén activas en este celular, se ofrece activarlas aquí mismo -->
    <div v-if="estado !== 'activo'" class="aviso-push">
      <ControlNotificaciones />
    </div>

    <div class="lista lista-una-columna">
      <div v-if="cargando && notificaciones.length === 0" class="mensaje">Cargando notificaciones…</div>
      <div v-else-if="error && notificaciones.length === 0" class="mensaje error">{{ error }}</div>
      <div v-else-if="notificaciones.length === 0" class="mensaje">
        Todavía no tienes notificaciones. Aquí verás los avisos de tus préstamos.
      </div>
      <RouterLink
        v-for="n in notificaciones"
        v-else
        :key="n.id"
        :to="{ name: 'mis-prestamos' }"
        class="fila notificacion"
        :class="{ nueva: !n.leida }"
      >
        <span class="notificacion-tipo" :class="n.tipo" aria-hidden="true"></span>
        <div class="fila-texto">
          <strong>{{ n.titulo }}<span v-if="!n.leida" class="visualmente-oculto"> (nueva)</span></strong>
          <p>{{ n.cuerpo }}</p>
          <span>{{ cuando(n.creadaEn) }}</span>
        </div>
      </RouterLink>
    </div>
  </section>
</template>
