<script setup>
// Consulta de equipos para el alumno: ver cuáles están disponibles y cuáles prestados.
// Al tocar uno se abre su ficha (foto grande, nombre, modelo y estado). No hay edición ni
// préstamo desde aquí: eso lo hace el administrador al escanear el QR.
// La API del catálogo no manda el código QR, así que tampoco se muestra.
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { api } from '@/services/api'
import AppIcono from '@/components/AppIcono.vue'
import FotoApi from '@/components/FotoApi.vue'

const equipos = ref([])
const cargando = ref(true)
const error = ref('')
const busqueda = ref('')
const filtroEstado = ref('')

const seleccionado = ref(null)
const dialogo = ref(null)

async function cargarEquipos() {
  error.value = ''
  try {
    equipos.value = await api('/catalogo')
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

const cuenta = (estado) => equipos.value.filter((e) => e.estado === estado).length

const filtros = computed(() => [
  { estado: '', texto: `Todos (${equipos.value.length})` },
  { estado: 'disponible', texto: `Disponibles (${cuenta('disponible')})` },
  { estado: 'prestado', texto: `Prestados (${cuenta('prestado')})` },
])

const equiposFiltrados = computed(() => {
  const texto = busqueda.value.trim().toLowerCase()
  return equipos.value.filter((e) =>
    (filtroEstado.value === '' || e.estado === filtroEstado.value) &&
    (e.nombre.toLowerCase().includes(texto) || (e.modelo ?? '').toLowerCase().includes(texto)))
})

const textoEstado = (estado) => (estado === 'disponible' ? 'Disponible' : 'Prestado')

// <dialog> nativo: oscurece el fondo, se cierra con Esc y regresa el foco a la fila.
async function abrirFicha(equipo) {
  seleccionado.value = equipo
  await nextTick()
  dialogo.value?.showModal()
}
function cerrarFicha() {
  dialogo.value?.close()
}
// Tocar fuera de la ficha (en el fondo oscuro) también la cierra.
function alTocarDialogo(evento) {
  if (evento.target === dialogo.value) cerrarFicha()
}

// Al recuperar la conexión, trae la lista actualizada.
onMounted(() => {
  cargarEquipos()
  window.addEventListener('online', cargarEquipos)
})
onUnmounted(() => window.removeEventListener('online', cargarEquipos))
</script>

<template>
  <section class="pantalla">
    <header class="barra">
      <h1><AppIcono nombre="equipo" /> Equipos</h1>
    </header>

    <input v-model="busqueda" type="search" class="buscador" placeholder="Buscar por nombre o modelo">
    <div class="filtros">
      <button
        v-for="f in filtros"
        :key="f.estado"
        type="button"
        class="filtro"
        :class="{ activo: filtroEstado === f.estado }"
        @click="filtroEstado = f.estado"
      >
        {{ f.texto }}
      </button>
    </div>

    <div class="lista">
      <div v-if="cargando" class="mensaje">Cargando equipos…</div>
      <div v-else-if="error" class="mensaje error">{{ error }}</div>
      <div v-else-if="equipos.length === 0" class="mensaje">No hay equipos registrados.</div>
      <div v-else-if="equiposFiltrados.length === 0" class="mensaje">Ningún equipo coincide con la búsqueda o el filtro.</div>
      <template v-else>
        <button
          v-for="e in equiposFiltrados"
          :key="e.id"
          type="button"
          class="fila fila-boton"
          @click="abrirFicha(e)"
        >
          <div class="fila-con-avatar">
            <span class="miniatura-equipo" aria-hidden="true">
              <FotoApi :ruta="`/catalogo/${e.id}/foto`" :version="e.fotoActualizadaEn" miniatura>
                <AppIcono nombre="equipo" />
              </FotoApi>
            </span>
            <div class="fila-texto">
              <strong>{{ e.nombre }}</strong>
              <span>{{ e.modelo ?? 'Sin modelo' }}</span>
            </div>
          </div>
          <span class="etiqueta" :class="e.estado">{{ textoEstado(e.estado) }}</span>
        </button>
      </template>
    </div>

    <p class="nota">Para pedir un equipo disponible, acude con el administrador para que escanee su código QR.</p>

    <dialog ref="dialogo" class="ficha" aria-labelledby="ficha-titulo" @click="alTocarDialogo" @close="seleccionado = null">
      <div v-if="seleccionado" class="ficha-contenido">
        <button type="button" class="ficha-cerrar" aria-label="Cerrar" @click="cerrarFicha">✕</button>

        <div class="ficha-foto">
          <FotoApi
            :ruta="`/catalogo/${seleccionado.id}/foto`"
            :version="seleccionado.fotoActualizadaEn"
            :alt="`Foto de ${seleccionado.nombre}`"
          >
            <AppIcono nombre="equipo" class="ficha-icono" />
          </FotoApi>
        </div>

        <div class="ficha-datos">
          <span class="etiqueta" :class="seleccionado.estado">{{ textoEstado(seleccionado.estado) }}</span>
          <h2 id="ficha-titulo">{{ seleccionado.nombre }}</h2>
          <p class="ficha-modelo">{{ seleccionado.modelo ?? 'Sin modelo registrado' }}</p>

          <p class="ficha-aviso" :class="seleccionado.estado">
            <template v-if="seleccionado.estado === 'disponible'">
              Este equipo está disponible. Pídelo al administrador para que registre el préstamo.
            </template>
            <template v-else>
              Este equipo está prestado en este momento. Vuelve a consultar más tarde.
            </template>
          </p>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.fila-boton {
  width: 100%;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.fila-boton:hover {
  border-color: var(--acento);
}

.nota {
  margin-top: 1rem;
  font-size: 0.85rem;
  color: var(--texto-suave);
  text-align: center;
}

/* ---------- Ficha del equipo ---------- */
.ficha {
  width: min(420px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  padding: 0;
  border: none;
  border-radius: 16px;
  background-color: var(--tarjeta);
  color: var(--texto);
  box-shadow: 0 12px 40px rgba(19, 35, 63, 0.25);
  overflow: auto;
}
.ficha::backdrop {
  background-color: rgba(19, 35, 63, 0.45);
}
.ficha-contenido {
  position: relative;
}
.ficha-cerrar {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.9);
  color: var(--texto);
  font-size: 16px;
  cursor: pointer;
  box-shadow: var(--sombra);
}
.ficha-foto {
  aspect-ratio: 4 / 3;
  display: grid;
  place-items: center;
  background-color: var(--acento-fondo);
  color: var(--acento);
  overflow: hidden;
}
.ficha-icono {
  width: 64px;
  height: 64px;
}
.ficha-datos {
  padding: 16px 18px 20px;
}
.ficha-datos h2 {
  margin: 10px 0 4px;
  font-size: 1.3rem;
}
.ficha-modelo {
  margin: 0 0 14px;
  color: var(--texto-suave);
}
.ficha-aviso {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.9rem;
}
.ficha-aviso.disponible {
  background-color: var(--verde-fondo);
  color: var(--verde);
}
.ficha-aviso.prestado {
  background-color: var(--naranja-fondo);
  color: var(--naranja);
}
</style>
