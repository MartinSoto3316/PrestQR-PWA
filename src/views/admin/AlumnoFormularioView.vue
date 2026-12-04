<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useConexion } from '@/composables/useConexion'
import AppIcono from '@/components/AppIcono.vue'

// Sin id → alta de alumno (incluye contraseña inicial). Con id → edición de sus datos.
// La contraseña se cambia desde el detalle con "Restablecer contraseña".
const props = defineProps({ id: { type: String, default: null } })
const router = useRouter()
const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const esEdicion = computed(() => props.id !== null)

const nombre = ref('')
const matricula = ref('')
const email = ref('')
const carrera = ref('')
const password = ref('')
const verPassword = ref(false)
const cargando = ref(false)
const enviando = ref(false)
const error = ref('')

const emailValido = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
const passwordValida = computed(() => esEdicion.value || password.value.length >= 8)
const puedeGuardar = computed(() =>
  enLinea.value &&
  !enviando.value &&
  nombre.value.trim() !== '' &&
  matricula.value.trim() !== '' &&
  emailValido.value &&
  passwordValida.value)

watch(() => props.id, async (id) => {
  error.value = ''
  if (id === null) return
  cargando.value = true
  try {
    const alumno = await api(`/alumnos/${id}`)
    nombre.value = alumno.nombre
    matricula.value = alumno.matricula
    email.value = alumno.email
    carrera.value = alumno.carrera ?? ''
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}, { immediate: true })

async function guardar() {
  enviando.value = true
  const datos = {
    nombre: nombre.value.trim(),
    matricula: matricula.value.trim(),
    email: email.value.trim().toLowerCase(),
    carrera: carrera.value.trim() || null,
  }
  try {
    const alumno = esEdicion.value
      ? await api(`/alumnos/${props.id}`, { method: 'PUT', body: datos })
      : await api('/alumnos', { method: 'POST', body: { ...datos, password: password.value } })

    mostrarToast(esEdicion.value ? 'Alumno actualizado' : 'Alumno registrado')
    router.replace({ name: 'alumno-detalle', params: { id: alumno.id } })
  } catch (e) {
    // Por ejemplo, correo o matrícula repetidos (la API responde 409).
    mostrarToast(e.message, true)
  } finally {
    enviando.value = false
  }
}

// Para que el teclado del celular no tape el campo activo.
function centrar(evento) {
  setTimeout(() => evento.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}
</script>

<template>
  <section class="pantalla pantalla-angosta">
    <header class="barra">
      <h1>
        <RouterLink
          :to="esEdicion ? { name: 'alumno-detalle', params: { id } } : { name: 'alumnos' }"
          class="volver"
          aria-label="Volver"
        >
          <AppIcono nombre="atras" />
        </RouterLink>
        {{ esEdicion ? 'Editar alumno' : 'Nuevo alumno' }}
      </h1>
    </header>

    <div v-if="error" class="mensaje error">{{ error }}</div>
    <div v-else-if="cargando" class="mensaje">Cargando…</div>

    <form v-else class="formulario" @submit.prevent="guardar" @focusin="centrar">
      <label class="campo">
        <span>Nombre completo</span>
        <input v-model="nombre" type="text" placeholder="María López García" maxlength="100" autocomplete="off" required>
      </label>

      <label class="campo">
        <span>Matrícula</span>
        <input
          v-model="matricula"
          type="text"
          placeholder="1223100123"
          maxlength="20"
          autocapitalize="characters"
          autocomplete="off"
          required
        >
      </label>

      <label class="campo">
        <span>Correo</span>
        <input
          v-model="email"
          type="email"
          placeholder="alumno@uts.edu.mx"
          maxlength="150"
          autocapitalize="off"
          autocomplete="off"
          required
        >
        <em>Con este correo inicia sesión en la app.</em>
      </label>

      <label class="campo">
        <span>Carrera <em>(opcional)</em></span>
        <input v-model="carrera" type="text" placeholder="Ingeniería en Software" maxlength="100" autocomplete="off">
      </label>

      <label v-if="!esEdicion" class="campo">
        <span>Contraseña inicial</span>
        <div class="campo-con-boton">
          <input
            v-model="password"
            :type="verPassword ? 'text' : 'password'"
            placeholder="Mínimo 8 caracteres"
            minlength="8"
            maxlength="100"
            autocomplete="new-password"
            required
          >
          <button type="button" class="boton boton-secundario" @click="verPassword = !verPassword">
            {{ verPassword ? 'Ocultar' : 'Ver' }}
          </button>
        </div>
        <em>Entrégasela al alumno; podrás restablecerla después si la olvida.</em>
      </label>

      <button type="submit" class="boton boton-principal" :disabled="!puedeGuardar">
        {{ enviando ? 'Guardando…' : (esEdicion ? 'Guardar cambios' : 'Registrar alumno') }}
      </button>
    </form>
  </section>
</template>
