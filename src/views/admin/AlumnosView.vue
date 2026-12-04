<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/services/api'
import { normalizar } from '@/utils/texto'
import AppIcono from '@/components/AppIcono.vue'
import AvatarFoto from '@/components/AvatarFoto.vue'

const alumnos = ref([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')
const filtroActivo = ref('')

const filtros = [
  { valor: '', texto: 'Todos' },
  { valor: 'activos', texto: 'Activos' },
  { valor: 'inactivos', texto: 'Desactivados' },
]

// Se descarga la lista completa (un grupo escolar es pequeño) y se filtra en el celular,
// así la búsqueda responde al instante y funciona con los datos guardados si no hay red.
async function cargarAlumnos() {
  error.value = ''
  try {
    alumnos.value = await api('/alumnos')
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

const alumnosFiltrados = computed(() => {
  const texto = normalizar(busqueda.value.trim())
  return alumnos.value.filter((a) =>
    (filtroActivo.value === '' || (filtroActivo.value === 'activos') === a.activo) &&
    (normalizar(a.nombre).includes(texto) ||
      normalizar(a.matricula).includes(texto) ||
      normalizar(a.email).includes(texto)))
})

onMounted(() => {
  cargarAlumnos()
  window.addEventListener('online', cargarAlumnos)
})
onUnmounted(() => window.removeEventListener('online', cargarAlumnos))
</script>

<template>
  <section class="pantalla">
    <header class="barra">
      <h1><AppIcono nombre="alumnos" /> Alumnos</h1>
      <RouterLink :to="{ name: 'alumno-nuevo' }" class="boton-icono" title="Nuevo alumno" aria-label="Nuevo alumno">
        <AppIcono nombre="mas" />
      </RouterLink>
    </header>

    <input
      v-model="busqueda"
      type="search"
      class="buscador"
      placeholder="Buscar por nombre, matrícula o correo"
      enterkeyhint="search"
    >
    <div class="filtros">
      <button
        v-for="f in filtros"
        :key="f.valor"
        type="button"
        class="filtro"
        :class="{ activo: filtroActivo === f.valor }"
        @click="filtroActivo = f.valor"
      >
        {{ f.texto }}
      </button>
    </div>

    <div class="lista">
      <div v-if="cargando" class="mensaje">Cargando alumnos…</div>
      <div v-else-if="error" class="mensaje error">{{ error }}</div>
      <div v-else-if="alumnos.length === 0" class="mensaje">No hay alumnos registrados.</div>
      <div v-else-if="alumnosFiltrados.length === 0" class="mensaje">Ningún alumno coincide con la búsqueda o el filtro.</div>
      <template v-else>
        <RouterLink
          v-for="a in alumnosFiltrados"
          :key="a.id"
          :to="{ name: 'alumno-detalle', params: { id: a.id } }"
          class="fila"
          :class="{ 'fila-inactiva': !a.activo }"
        >
          <div class="fila-con-avatar">
            <AvatarFoto :nombre="a.nombre" :ruta="`/alumnos/${a.id}/foto`" :version="a.fotoActualizadaEn" />
            <div class="fila-texto">
              <strong>{{ a.nombre }}</strong>
              <span>{{ a.matricula }}<template v-if="a.carrera"> · {{ a.carrera }}</template></span>
            </div>
          </div>
          <span v-if="!a.activo" class="etiqueta inactivo">Desactivado</span>
        </RouterLink>
      </template>
    </div>
  </section>
</template>
