<script setup>
import { ref, onMounted } from 'vue'
import { api } from '@/services/api'
import { formatearFecha } from '@/utils/fechas' // Asegúrate de tener esta utilidad creada como dice el doc

const cargando = ref(true)
const prestamosActivos = ref([])
const historial = ref([])

const cargarPrestamos = async () => {
  try {
    cargando.value = true
    // Aquí usamos el endpoint recomendado en las decisiones del proyecto
    const data = await api('/me/prestamos')
    prestamosActivos.value = data.activos || []
    historial.value = data.historial || []
  } catch (error) {
    console.error('Error al cargar mis préstamos', error)
  } finally {
    cargando.value = false
  }
}

const estaVencido = (prestamo) => {
  // Asumiendo que la API te manda si está vencido o lo calculamos
  if (prestamo.vencido !== undefined) return prestamo.vencido
  const hoy = new Date().setHours(0,0,0,0)
  const limite = new Date(prestamo.fechaLimite).setHours(0,0,0,0)
  return limite < hoy
}

onMounted(cargarPrestamos)
</script>

<template>
  <section class="pantalla">
    <header class="cabecera">
      <h1>Mis Préstamos</h1>
      <p class="texto-suave">Consulta tus equipos y fechas límite</p>
    </header>

    <div v-if="cargando" class="cargando">Cargando información...</div>

    <div v-else class="contenido">
      <!-- Préstamos Activos -->
      <div class="seccion">
        <h2>Activos</h2>
        <p v-if="prestamosActivos.length === 0" class="texto-suave">No tienes préstamos activos.</p>
        
        <div v-for="p in prestamosActivos" :key="p.id" class="tarjeta-prestamo" :class="{ 'vencido': estaVencido(p) }">
          <div class="info-principal">
            <h3>{{ p.equipo.nombre }}</h3>
            <span class="codigo">{{ p.equipo.codigo }}</span>
          </div>
          <div class="fechas">
            <p>Prestado: {{ formatearFecha(p.fechaPrestamo) }}</p>
            <p><strong>Límite: {{ formatearFecha(p.fechaLimite) }}</strong></p>
            <span v-if="estaVencido(p)" class="etiqueta-vencido">⚠ Vencido</span>
          </div>
        </div>
      </div>

      <!-- Historial -->
      <div class="seccion">
        <h2>Historial</h2>
        <p v-if="historial.length === 0" class="texto-suave">Aún no tienes historial.</p>
        
        <div v-for="h in historial" :key="h.id" class="tarjeta-prestamo historial">
          <div class="info-principal">
            <h3>{{ h.equipo.nombre }}</h3>
            <span class="estado">{{ h.estado }}</span>
          </div>
          <p class="texto-suave">Devuelto el: {{ formatearFecha(h.fechaDevolucion) }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pantalla { padding: 16px; }
.cabecera { margin-bottom: 24px; }
.seccion { margin-bottom: 32px; }
.tarjeta-prestamo { background: white; padding: 16px; border-radius: 8px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); border-left: 4px solid #3b82f6; }
.tarjeta-prestamo.vencido { border-left-color: #ef4444; background: #fef2f2; }
.tarjeta-prestamo.historial { border-left-color: #9ca3af; background: #f9fafb; opacity: 0.8; }
.info-principal { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.info-principal h3 { margin: 0; font-size: 1.1rem; }
.codigo { font-size: 0.8rem; background: #e5e7eb; padding: 2px 6px; border-radius: 4px; }
.fechas p { margin: 4px 0; font-size: 0.9rem; }
.etiqueta-vencido { display: inline-block; margin-top: 8px; background: #ef4444; color: white; font-size: 0.75rem; padding: 4px 8px; border-radius: 12px; font-weight: bold; }
</style>