<script setup>
import { ref, onMounted } from 'vue'
import { api } from '@/services/api'
import { useToast } from '@/composables/useToast' // Asumo que tienen este composable por el sw.js

const toast = useToast()
const cargando = ref(true)
const estadisticas = ref({
  equiposDisponibles: 0,
  equiposPrestados: 0,
  prestamosActivos: 0,
  prestamosVencidos: 0,
  prestamosMes: 0,
  topEquipos: [],
  prestamosPorMes: [] // { mes: 'Ene', cantidad: 10 }
})

// NOTA: Ajusta la ruta '/dashboard' al endpoint real que haya creado Martin en la API
const cargarEstadisticas = async () => {
  try {
    cargando.value = true
    // const data = await api('/dashboard/estadisticas') 
    // estadisticas.value = data
    
    // Datos simulados mientras la API tiene el endpoint
    estadisticas.value = {
      equiposDisponibles: 45,
      equiposPrestados: 12,
      prestamosActivos: 12,
      prestamosVencidos: 3,
      prestamosMes: 28,
      topEquipos: [
        { nombre: 'Laptop Dell XPS', veces: 15 },
        { nombre: 'Proyector Epson', veces: 10 },
        { nombre: 'Kit Arduino', veces: 8 }
      ],
      prestamosPorMes: [
        { mes: 'Ago', cantidad: 15 },
        { mes: 'Sep', cantidad: 22 },
        { mes: 'Oct', cantidad: 28 }
      ]
    }
  } catch (error) {
    toast.error('Error al cargar el dashboard')
  } finally {
    cargando.value = false
  }
}

onMounted(cargarEstadisticas)
</script>

<template>
  <section class="pantalla">
    <header class="cabecera">
      <h1>Dashboard</h1>
      <p class="texto-suave">Resumen general de PrestQR</p>
    </header>

    <div v-if="cargando" class="cargando">Cargando estadísticas...</div>

    <div v-else class="contenido">
      <!-- Tarjetas de resumen -->
      <div class="grid-tarjetas">
        <div class="tarjeta borde-verde">
          <span class="numero">{{ estadisticas.equiposDisponibles }}</span>
          <span class="etiqueta">Equipos Disponibles</span>
        </div>
        <div class="tarjeta borde-naranja">
          <span class="numero">{{ estadisticas.equiposPrestados }}</span>
          <span class="etiqueta">Equipos Prestados</span>
        </div>
        <div class="tarjeta borde-rojo">
          <span class="numero">{{ estadisticas.prestamosVencidos }}</span>
          <span class="etiqueta">Préstamos Vencidos</span>
        </div>
        <div class="tarjeta borde-azul">
          <span class="numero">{{ estadisticas.prestamosMes }}</span>
          <span class="etiqueta">Préstamos este mes</span>
        </div>
      </div>

      <!-- Top Equipos -->
      <div class="seccion">
        <h2>Equipos más prestados</h2>
        <ul class="lista-top">
          <li v-for="(eq, index) in estadisticas.topEquipos" :key="index">
            <span>{{ eq.nombre }}</span>
            <strong>{{ eq.veces }} préstamos</strong>
          </li>
        </ul>
      </div>

      <!-- Gráfica simple (CSS puro para evitar dependencias) -->
      <div class="seccion">
        <h2>Préstamos por mes</h2>
        <div class="grafica">
          <div v-for="item in estadisticas.prestamosPorMes" :key="item.mes" class="barra-contenedor">
            <div class="barra" :style="{ height: `${(item.cantidad / 30) * 100}%` }"></div>
            <span class="mes">{{ item.mes }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* Estilos locales para que no dependas de clases externas si no existen */
.pantalla { padding: 16px; }
.cabecera { margin-bottom: 24px; }
.grid-tarjetas { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
.tarjeta { background: white; padding: 16px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); display: flex; flex-direction: column; border-left: 4px solid #ccc; }
.borde-verde { border-color: #10b981; }
.borde-naranja { border-color: #f59e0b; }
.borde-rojo { border-color: #ef4444; }
.borde-azul { border-color: #3b82f6; }
.numero { font-size: 2rem; font-weight: bold; }
.etiqueta { font-size: 0.85rem; color: #666; }
.seccion { margin-bottom: 24px; }
.lista-top { list-style: none; padding: 0; }
.lista-top li { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
.grafica { display: flex; align-items: flex-end; gap: 16px; height: 150px; padding-top: 20px; }
.barra-contenedor { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; }
.barra { width: 100%; background: #3b82f6; border-radius: 4px 4px 0 0; min-height: 4px; }
.mes { margin-top: 8px; font-size: 0.85rem; }
</style>