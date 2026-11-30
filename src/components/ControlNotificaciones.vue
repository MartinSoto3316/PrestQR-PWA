<script setup>
import { computed, onMounted } from 'vue'
import { usePush } from '@/composables/usePush'
import { useToast } from '@/composables/useToast'
import { useConexion } from '@/composables/useConexion'

// Interruptor "Recibir notificaciones" con la explicación de por qué no se puede activar, si es el caso.
const { estado, ocupado, activo, revisar, activar, desactivar } = usePush()
const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const ayuda = {
  cargando: 'Revisando…',
  'no-soportado': 'Este navegador no permite notificaciones. Usa Chrome en Android o Safari en iPhone con la app instalada.',
  'instalar-ios': 'En iPhone primero instala la app: toca Compartir y luego "Agregar a inicio". Ábrela desde ese ícono.',
  'sin-servidor': 'Las notificaciones todavía no están disponibles. Avisa al encargado del laboratorio.',
  bloqueado: 'Bloqueaste las notificaciones. Permítelas en los ajustes del navegador para esta app y vuelve a entrar.',
  inactivo: 'Recibe avisos al prestarte un equipo, un día antes de la fecha límite, si se vence y al devolverlo.',
  activo: 'Este celular recibe avisos de tus préstamos.',
}

const disponible = computed(() => ['activo', 'inactivo'].includes(estado.value))

async function cambiar(evento) {
  try {
    if (activo.value) {
      await desactivar()
      mostrarToast('Notificaciones desactivadas')
    } else {
      await activar()
      mostrarToast('Notificaciones activadas')
    }
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    // El navegador cambia la casilla al tocarla; se ajusta al estado real por si algo falló.
    evento.target.checked = activo.value
  }
}

onMounted(revisar)
</script>

<template>
  <div class="control-notificaciones">
    <label class="dato dato-interruptor">
      <span>Recibir notificaciones</span>
      <input
        type="checkbox"
        class="interruptor"
        role="switch"
        :checked="activo"
        :disabled="!disponible || ocupado || !enLinea"
        aria-describedby="ayuda-push"
        @change="cambiar"
      >
    </label>
    <p id="ayuda-push" class="texto-suave ayuda-push" :class="{ rojo: estado === 'bloqueado' }">{{ ayuda[estado] }}</p>
  </div>
</template>
