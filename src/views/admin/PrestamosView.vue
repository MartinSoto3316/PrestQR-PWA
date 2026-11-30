<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { normalizar } from '@/utils/texto'
import AppIcono from '@/components/AppIcono.vue'
import FilaPrestamo from '@/components/FilaPrestamo.vue'

const route = useRoute()
const router = useRouter()

// Cada filtro es una consulta a la API (así no se descarga todo el historial para ver los activos).
const filtros = [
  { valor: 'activos', texto: 'Activos', consulta: '?estado=activo', vacio: 'No hay préstamos activos.' },
  { valor: 'vencidos', texto: 'Vencidos', consulta: '?vencidos=true', vacio: 'No hay préstamos vencidos. 🎉' },
  { valor: 'historial', texto: 'Historial', consulta: '?estado=completado', vacio: 'Todavía no hay préstamos devueltos.' },
  { valor: 'todos', texto: 'Todos', consulta: '', vacio: 'Todavía no hay préstamos registrados.' },
]

// El filtro va en la URL (/#/prestamos?filtro=vencidos) para que otras pantallas, como el dashboard,
// puedan enlazar directo a los vencidos y para que "atrás" desde el detalle conserve el filtro.
const filtro = computed(() => filtros.find((f) => f.valor === route.query.filtro) ?? filtros[0])

const prestamos = ref([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')
let consultaActual = 0

async function cargarPrestamos() {
  const consulta = ++consultaActual
  cargando.value = true
  error.value = ''
  try {
    const datos = await api(`/prestamos${filtro.value.consulta}`)
    // Si el usuario cambió de filtro mientras llegaba la respuesta, se descarta.
    if (consulta === consultaActual) prestamos.value = datos
  } catch (e) {
    if (consulta === consultaActual) error.value = e.message
  } finally {
    if (consulta === consultaActual) cargando.value = false
  }
}

function elegirFiltro(valor) {
  router.replace({ query: valor === 'activos' ? {} : { filtro: valor } })
}

const prestamosFiltrados = computed(() => {
  const texto = normalizar(busqueda.value.trim())
  if (!texto) return prestamos.value
  return prestamos.value.filter((p) =>
    normalizar(p.alumnoNombre).includes(texto) ||
    normalizar(p.alumnoMatricula).includes(texto) ||
    normalizar(p.equipoNombre).includes(texto) ||
    normalizar(p.equipoCodigoQr).includes(texto))
})

watch(filtro, cargarPrestamos)
onMounted(() => {
  cargarPrestamos()
  window.addEventListener('online', cargarPrestamos)
})
onUnmounted(() => window.removeEventListener('online', cargarPrestamos))
</script>

<template>
  <section class="pantalla">
    <header class="barra">
      <h1><AppIcono nombre="lista" /> Préstamos</h1>
    </header>

    <input
      v-model="busqueda"
      type="search"
      class="buscador"
      placeholder="Buscar por alumno, matrícula o equipo"
      enterkeyhint="search"
    >
    <div class="filtros">
      <button
        v-for="f in filtros"
        :key="f.valor"
        type="button"
        class="filtro"
        :class="{ activo: filtro.valor === f.valor }"
        @click="elegirFiltro(f.valor)"
      >
        {{ f.texto }}
      </button>
    </div>

    <p v-if="!cargando && !error && prestamos.length" class="texto-suave contador">
      {{ prestamosFiltrados.length }} de {{ prestamos.length }} préstamo{{ prestamos.length === 1 ? '' : 's' }}
    </p>

    <div class="lista">
      <div v-if="cargando" class="mensaje">Cargando préstamos…</div>
      <div v-else-if="error" class="mensaje error">{{ error }}</div>
      <div v-else-if="prestamos.length === 0" class="mensaje">{{ filtro.vacio }}</div>
      <div v-else-if="prestamosFiltrados.length === 0" class="mensaje">Ningún préstamo coincide con la búsqueda.</div>
      <FilaPrestamo v-for="p in prestamosFiltrados" v-else :key="p.id" :prestamo="p" />
    </div>
  </section>
</template>
