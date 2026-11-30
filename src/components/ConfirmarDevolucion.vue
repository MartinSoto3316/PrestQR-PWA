<script setup>
// Confirmación de devolución de un equipo prestado. La fecha y hora de devolución las pone el servidor.
import { ref } from 'vue'
import { api } from '@/services/api'
import { useConexion } from '@/composables/useConexion'
import { useToast } from '@/composables/useToast'
import { formatearFecha, formatearFechaHora } from '@/utils/fechas'

const props = defineProps({ prestamo: { type: Object, required: true } })
const emit = defineEmits(['devuelto'])

const { enLinea } = useConexion()
const { mostrarToast } = useToast()
const enviando = ref(false)
const error = ref('')

async function confirmar() {
  if (enviando.value || !enLinea.value) return
  enviando.value = true
  error.value = ''
  try {
    await api(`/prestamos/${props.prestamo.id}/devolucion`, { method: 'POST' })
    mostrarToast('Devolución registrada')
    emit('devuelto')
  } catch (e) {
    // Por ejemplo 409 si la devolución ya se registró desde otro celular.
    error.value = e.message
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="formulario">
    <h2 class="titulo-formulario">
      Préstamo activo
      <span v-if="prestamo.vencido" class="etiqueta vencido">Vencido</span>
    </h2>

    <div class="datos">
      <div class="dato"><span>Alumno</span><strong>{{ prestamo.alumnoNombre }}</strong></div>
      <div class="dato"><span>Matrícula</span><strong>{{ prestamo.alumnoMatricula }}</strong></div>
      <div class="dato"><span>Prestado</span><strong>{{ formatearFechaHora(prestamo.fechaPrestamo) }}</strong></div>
      <div class="dato">
        <span>Fecha límite</span>
        <strong :class="{ rojo: prestamo.vencido }">{{ formatearFecha(prestamo.fechaLimite) }}</strong>
      </div>
      <div v-if="prestamo.observaciones" class="dato dato-largo">
        <span>Observaciones</span><strong>{{ prestamo.observaciones }}</strong>
      </div>
    </div>

    <div v-if="error" class="mensaje error">{{ error }}</div>

    <button type="button" class="boton boton-principal" :disabled="enviando || !enLinea" @click="confirmar">
      {{ enviando ? 'Registrando…' : 'Confirmar devolución' }}
    </button>
    <p v-if="!enLinea" class="texto-suave texto-centro">Sin conexión: no se pueden registrar devoluciones.</p>
  </div>
</template>
