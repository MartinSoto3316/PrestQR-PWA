<script setup>
// Formulario para prestar un equipo disponible: alumno, fecha límite y observaciones.
// La fecha del préstamo NO se pide: la pone el servidor (R6). La API valida las reglas (R1–R8).
import { computed, onUnmounted, ref, watch } from 'vue'
import { api } from '@/services/api'
import { useConexion } from '@/composables/useConexion'
import { agregarPrestamoActivo } from '@/composables/useDevolucionesPendientes'
import { useToast } from '@/composables/useToast'
import { hoyHermosillo, sumarDias } from '@/utils/fechas'
import AvatarFoto from './AvatarFoto.vue'

const props = defineProps({ equipo: { type: Object, required: true } })
const emit = defineEmits(['registrado'])

const { enLinea } = useConexion()
const { mostrarToast } = useToast()

const hoy = hoyHermosillo()
const busqueda = ref('')
const resultados = ref([])
const buscando = ref(false)
const errorBusqueda = ref('')
const alumno = ref(null)
const fechaLimite = ref(sumarDias(hoy, 7)) // sugerencia: una semana
const observaciones = ref('')
const enviando = ref(false)
const error = ref('')

// Búsqueda en la API (no se descarga la lista completa): 2+ caracteres y 300 ms sin teclear.
let temporizador
let ultimaBusqueda = 0
watch(busqueda, (texto) => {
  clearTimeout(temporizador)
  errorBusqueda.value = ''
  if (texto.trim().length < 2) {
    resultados.value = []
    buscando.value = false
    return
  }
  buscando.value = true
  temporizador = setTimeout(() => buscarAlumnos(texto.trim()), 300)
})
onUnmounted(() => clearTimeout(temporizador))

async function buscarAlumnos(texto) {
  const numero = ++ultimaBusqueda
  try {
    const lista = await api(`/alumnos?buscar=${encodeURIComponent(texto)}`)
    // Si mientras tanto se escribió otra cosa, esta respuesta ya no sirve.
    if (numero === ultimaBusqueda) resultados.value = lista
  } catch (e) {
    if (numero === ultimaBusqueda) errorBusqueda.value = e.message
  } finally {
    if (numero === ultimaBusqueda) buscando.value = false
  }
}

function elegir(a) {
  alumno.value = a
  busqueda.value = ''
  resultados.value = []
}

const puedeEnviar = computed(() =>
  alumno.value && fechaLimite.value && fechaLimite.value >= hoy && !enviando.value && enLinea.value,
)

async function registrar() {
  if (!puedeEnviar.value) return
  enviando.value = true
  error.value = ''
  try {
    const prestamo = await api('/prestamos', {
      method: 'POST',
      body: {
        equipoId: props.equipo.id,
        alumnoId: alumno.value.id,
        fechaLimite: fechaLimite.value,
        observaciones: observaciones.value.trim() || null,
      },
    })
    // Se guarda en el celular por si el equipo se devuelve después sin conexión.
    agregarPrestamoActivo(prestamo)
    mostrarToast('Préstamo registrado')
    emit('registrado')
  } catch (e) {
    // Por ejemplo 409 si otro celular prestó el equipo antes, o 400 si la fecha no es válida.
    error.value = e.message
  } finally {
    enviando.value = false
  }
}

// Que el teclado del celular no tape el campo activo.
function centrar(evento) {
  setTimeout(() => evento.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}
</script>

<template>
  <form class="formulario" @submit.prevent="registrar" @focusin="centrar">
    <h2 class="titulo-formulario">Registrar préstamo</h2>

    <!-- Alumno -->
    <div v-if="alumno" class="campo">
      <span>Alumno</span>
      <div class="fila">
        <div class="fila-con-avatar">
          <!-- Grande: el admin compara la foto con la persona que pide el equipo. -->
          <AvatarFoto grande :nombre="alumno.nombre" :ruta="`/alumnos/${alumno.id}/foto`" :version="alumno.fotoActualizadaEn" />
          <div class="fila-texto">
            <strong>{{ alumno.nombre }}</strong>
            <span>{{ alumno.matricula }}</span>
          </div>
        </div>
        <button type="button" class="boton-transparente enlace" @click="alumno = null">Cambiar</button>
      </div>
    </div>
    <div v-else class="campo">
      <label for="buscar-alumno"><span>Alumno</span></label>
      <input
        id="buscar-alumno"
        v-model="busqueda"
        type="search"
        placeholder="Nombre o matrícula"
        enterkeyhint="search"
        autocomplete="off"
        @keydown.enter.prevent
      >
      <div v-if="busqueda.trim().length >= 2" class="lista lista-una-columna resultados-alumnos">
        <div v-if="buscando" class="mensaje">Buscando…</div>
        <div v-else-if="errorBusqueda" class="mensaje error">{{ errorBusqueda }}</div>
        <div v-else-if="resultados.length === 0" class="mensaje">No hay alumnos que coincidan.</div>
        <button
          v-for="a in resultados"
          v-else
          :key="a.id"
          type="button"
          class="fila"
          :class="{ 'fila-inactiva': !a.activo }"
          :disabled="!a.activo"
          @click="elegir(a)"
        >
          <div class="fila-con-avatar">
            <AvatarFoto :nombre="a.nombre" :ruta="`/alumnos/${a.id}/foto`" :version="a.fotoActualizadaEn" />
            <div class="fila-texto">
              <strong>{{ a.nombre }}</strong>
              <span>{{ a.matricula }}<template v-if="!a.activo"> · Cuenta desactivada</template></span>
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- Fecha límite: selector nativo del celular, sin días anteriores a hoy (Hermosillo) -->
    <label class="campo">
      <span>Fecha límite de devolución</span>
      <input v-model="fechaLimite" type="date" :min="hoy" required>
    </label>

    <label class="campo">
      <span>Observaciones <em>(opcional)</em></span>
      <textarea v-model="observaciones" rows="2" maxlength="500" placeholder="Ej. Se entrega con cargador" />
    </label>

    <div v-if="error" class="mensaje error">{{ error }}</div>

    <button type="submit" class="boton boton-principal" :disabled="!puedeEnviar">
      {{ enviando ? 'Registrando…' : 'Registrar préstamo' }}
    </button>
    <p v-if="!enLinea" class="texto-suave texto-centro">Sin conexión: no se pueden registrar préstamos.</p>
  </form>
</template>
