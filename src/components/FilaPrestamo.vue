<script setup>
import { RouterLink } from 'vue-router'
import { formatearFecha } from '@/utils/fechas'

// sinAlumno: en el historial de un alumno no hace falta repetir su nombre en cada fila.
defineProps({
  prestamo: { type: Object, required: true },
  sinAlumno: { type: Boolean, default: false },
})
</script>

<template>
  <RouterLink :to="{ name: 'prestamo-detalle', params: { id: prestamo.id } }" class="fila">
    <div class="fila-texto">
      <strong>{{ sinAlumno ? prestamo.equipoNombre : prestamo.alumnoNombre }}</strong>
      <span>
        {{ prestamo.equipoCodigoQr }}<template v-if="!sinAlumno"> · {{ prestamo.equipoNombre }}</template>
      </span>
      <span>
        Prestado {{ formatearFecha(prestamo.fechaPrestamo) }} ·
        <template v-if="prestamo.fechaDevolucion">Devuelto {{ formatearFecha(prestamo.fechaDevolucion) }}</template>
        <template v-else>Límite {{ formatearFecha(prestamo.fechaLimite) }}</template>
      </span>
    </div>
    <span v-if="prestamo.vencido" class="etiqueta vencido">Vencido</span>
    <span v-else class="etiqueta" :class="prestamo.estado">{{ prestamo.estado === 'activo' ? 'Activo' : 'Devuelto' }}</span>
  </RouterLink>
</template>
