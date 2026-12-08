<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useConexion } from '@/composables/useConexion'
import AppIcono from '@/components/AppIcono.vue'
import EditorFoto from '@/components/EditorFoto.vue'
import FilaPrestamo from '@/components/FilaPrestamo.vue'

const props = defineProps({ id: { type: String, required: true } })
const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const alumno = ref(null)
const prestamos = ref([])
const error = ref('')
const cambiandoActivo = ref(false)

// Restablecer contraseña: formulario que se despliega dentro de la pantalla.
const mostrarPassword = ref(false)
const password = ref('')
const verPassword = ref(false)
const guardandoPassword = ref(false)

const activos = computed(() => prestamos.value.filter((p) => p.estado === 'activo'))
const vencidos = computed(() => activos.value.filter((p) => p.vencido))

watch(() => props.id, async (id) => {
  alumno.value = null
  prestamos.value = []
  error.value = ''
  mostrarPassword.value = false
  try {
    alumno.value = await api(`/alumnos/${id}`)
  } catch (e) {
    error.value = e.message
    return
  }
  // Si falla el historial, los datos del alumno siguen disponibles.
  try {
    prestamos.value = await api(`/alumnos/${id}/prestamos`)
  } catch (e) {
    mostrarToast(`No se pudo cargar el historial: ${e.message}`, true)
  }
}, { immediate: true })

async function cambiarActivo() {
  const activar = !alumno.value.activo
  const pregunta = activar
    ? `¿Activar la cuenta de ${alumno.value.nombre}? Podrá volver a iniciar sesión.`
    : `¿Desactivar la cuenta de ${alumno.value.nombre}? Ya no podrá iniciar sesión, pero su historial se conserva.`
  if (!window.confirm(pregunta)) return

  cambiandoActivo.value = true
  try {
    alumno.value = await api(`/alumnos/${props.id}/activo`, { method: 'PATCH', body: { activo: activar } })
    mostrarToast(activar ? 'Cuenta activada' : 'Cuenta desactivada')
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    cambiandoActivo.value = false
  }
}

async function restablecerPassword() {
  guardandoPassword.value = true
  try {
    await api(`/alumnos/${props.id}/password`, { method: 'PATCH', body: { password: password.value } })
    mostrarToast('Contraseña restablecida')
    password.value = ''
    mostrarPassword.value = false
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    guardandoPassword.value = false
  }
}

function centrar(evento) {
  setTimeout(() => evento.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}
</script>

<template>
  <section class="pantalla pantalla-angosta">
    <header class="barra">
      <h1>
        <RouterLink :to="{ name: 'alumnos' }" class="volver" aria-label="Volver"><AppIcono nombre="atras" /></RouterLink>
        Detalle del alumno
      </h1>
    </header>

    <div v-if="error" class="mensaje error">{{ error }}</div>
    <div v-else-if="!alumno" class="mensaje">Cargando…</div>
    <template v-else>
      <div class="perfil">
        <!-- El alumno puede poner su foto desde su perfil; aquí el admin la revisa, la reemplaza
             (por ejemplo, tomándosela en el mostrador) o la quita si no permite identificarlo. -->
        <EditorFoto
          forma="circulo"
          camara
          menu-al-tocar
          :nombre="alumno.nombre"
          :ruta="`/alumnos/${id}/foto`"
          :version="alumno.fotoActualizadaEn"
          @cambio="(version) => (alumno.fotoActualizadaEn = version)"
        />
        <strong>{{ alumno.nombre }}</strong>
        <span class="etiqueta" :class="alumno.activo ? 'completado' : 'inactivo'">
          {{ alumno.activo ? 'Cuenta activa' : 'Cuenta desactivada' }}
        </span>
      </div>

      <div class="datos">
        <div class="dato"><span>Matrícula</span><strong>{{ alumno.matricula }}</strong></div>
        <div class="dato"><span>Correo</span><strong class="texto-cortado">{{ alumno.email }}</strong></div>
        <div class="dato"><span>Carrera</span><strong>{{ alumno.carrera ?? 'Sin carrera' }}</strong></div>
        <div class="dato">
          <span>Préstamos activos</span>
          <strong>
            {{ activos.length }}
            <span v-if="vencidos.length" class="etiqueta vencido">{{ vencidos.length }} vencido{{ vencidos.length === 1 ? '' : 's' }}</span>
          </strong>
        </div>
      </div>

      <div class="acciones">
        <RouterLink :to="{ name: 'alumno-editar', params: { id } }" class="boton boton-secundario">Editar</RouterLink>
        <button
          type="button"
          class="boton"
          :class="alumno.activo ? 'boton-peligro' : 'boton-secundario'"
          :disabled="cambiandoActivo || !enLinea"
          @click="cambiarActivo"
        >
          {{ cambiandoActivo ? 'Guardando…' : (alumno.activo ? 'Desactivar' : 'Activar') }}
        </button>
      </div>

      <button
        v-if="!mostrarPassword"
        type="button"
        class="boton boton-secundario boton-suelto"
        @click="mostrarPassword = true"
      >
        Restablecer contraseña
      </button>
      <form v-else class="formulario tarjeta bloque-password" @submit.prevent="restablecerPassword" @focusin="centrar">
        <label class="campo">
          <span>Nueva contraseña</span>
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
          <em>Entrégasela al alumno. La contraseña anterior deja de funcionar.</em>
        </label>
        <div class="acciones acciones-formulario">
          <button type="button" class="boton boton-secundario" @click="mostrarPassword = false; password = ''">Cancelar</button>
          <button
            type="submit"
            class="boton boton-principal"
            :disabled="password.length < 8 || guardandoPassword || !enLinea"
          >
            {{ guardandoPassword ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </form>

      <div class="titulo-seccion"><h2>Historial de préstamos</h2></div>
      <div class="lista">
        <div v-if="prestamos.length === 0" class="mensaje">Este alumno todavía no tiene préstamos.</div>
        <FilaPrestamo v-for="p in prestamos" :key="p.id" :prestamo="p" sin-alumno />
      </div>
    </template>
  </section>
</template>
