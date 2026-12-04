<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { diasEntre, formatearFecha, formatearFechaHora, hoyHermosillo } from '@/utils/fechas'
import AppIcono from '@/components/AppIcono.vue'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()

const prestamo = ref(null)
const error = ref('')

watch(() => props.id, async (id) => {
  prestamo.value = null
  error.value = ''
  try {
    prestamo.value = await api(`/prestamos/${id}`)
  } catch (e) {
    error.value = e.message
  }
}, { immediate: true })

// Texto de ayuda según el estado: "Vence hoy", "Vence en 3 días", "Vencido hace 2 días", "Devuelto a tiempo".
const situacion = computed(() => {
  const p = prestamo.value
  if (!p) return ''
  if (p.estado === 'completado') {
    const diaDevolucion = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo' }).format(new Date(p.fechaDevolucion))
    const retraso = diasEntre(p.fechaLimite, diaDevolucion)
    return retraso > 0 ? `Devuelto con ${retraso} día${retraso === 1 ? '' : 's'} de retraso` : 'Devuelto a tiempo'
  }
  const dias = diasEntre(hoyHermosillo(), p.fechaLimite)
  if (dias < 0) return `Vencido hace ${-dias} día${dias === -1 ? '' : 's'}`
  if (dias === 0) return 'Vence hoy'
  return `Vence en ${dias} día${dias === 1 ? '' : 's'}`
})

// Vuelve a la pantalla anterior (lista con su filtro, historial del alumno o del equipo).
function volver() {
  if (window.history.state?.back) router.back()
  else router.replace({ name: 'prestamos' })
}
</script>

<template>
  <section class="pantalla pantalla-angosta">
    <header class="barra">
      <h1>
        <button type="button" class="volver boton-transparente" aria-label="Volver" @click="volver">
          <AppIcono nombre="atras" />
        </button>
        Préstamo #{{ id }}
      </h1>
    </header>

    <div v-if="error" class="mensaje error">{{ error }}</div>
    <div v-else-if="!prestamo" class="mensaje">Cargando…</div>
    <template v-else>
      <div class="tarjeta equipo-resumen">
        <div>
          <strong>{{ prestamo.equipoNombre }}</strong>
          <span class="texto-suave">{{ prestamo.equipoCodigoQr }}</span>
        </div>
        <span v-if="prestamo.vencido" class="etiqueta vencido">Vencido</span>
        <span v-else class="etiqueta" :class="prestamo.estado">{{ prestamo.estado === 'activo' ? 'Activo' : 'Devuelto' }}</span>
      </div>

      <p class="situacion" :class="{ rojo: prestamo.vencido }">{{ situacion }}</p>

      <div class="datos">
        <div class="dato"><span>Alumno</span><strong>{{ prestamo.alumnoNombre }}</strong></div>
        <div class="dato"><span>Matrícula</span><strong>{{ prestamo.alumnoMatricula }}</strong></div>
        <div class="dato"><span>Fecha de préstamo</span><strong>{{ formatearFechaHora(prestamo.fechaPrestamo) }}</strong></div>
        <div class="dato">
          <span>Fecha límite</span>
          <strong :class="{ rojo: prestamo.vencido }">{{ formatearFecha(prestamo.fechaLimite) }}</strong>
        </div>
        <div class="dato">
          <span>Devolución</span>
          <strong>{{ prestamo.fechaDevolucion ? formatearFechaHora(prestamo.fechaDevolucion) : 'Pendiente' }}</strong>
        </div>
        <div class="dato dato-largo">
          <span>Observaciones</span>
          <strong>{{ prestamo.observaciones || 'Sin observaciones' }}</strong>
        </div>
      </div>

      <div class="acciones">
        <RouterLink :to="{ name: 'alumno-detalle', params: { id: prestamo.alumnoId } }" class="boton boton-secundario">
          Ver alumno
        </RouterLink>
        <RouterLink :to="{ name: 'equipo-detalle', params: { id: prestamo.equipoId } }" class="boton boton-secundario">
          Ver equipo
        </RouterLink>
      </div>

      <p v-if="prestamo.estado === 'activo'" class="aviso texto-centro">
        Para registrar la devolución, escanea el QR del equipo en <RouterLink :to="{ name: 'escanear' }">Escanear</RouterLink>.
      </p>
    </template>
  </section>
</template>
