<script setup>
// "Cambiar mi contraseña" del perfil (admin y alumno). Usa PATCH /auth/password.
// Si la contraseña actual es incorrecta la API responde 400 (no 401), así que no se cierra la sesión.
import { computed, ref } from 'vue'
import { api } from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useConexion } from '@/composables/useConexion'

const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const abierto = ref(false)
const actual = ref('')
const nueva = ref('')
const confirmacion = ref('')
const verPassword = ref(false)
const guardando = ref(false)

const noCoinciden = computed(() => confirmacion.value.length > 0 && nueva.value !== confirmacion.value)
const valido = computed(() =>
  actual.value.length > 0 && nueva.value.length >= 8 && nueva.value === confirmacion.value)

function cerrar() {
  abierto.value = false
  actual.value = ''
  nueva.value = ''
  confirmacion.value = ''
  verPassword.value = false
}

async function guardar() {
  guardando.value = true
  try {
    await api('/auth/password', {
      method: 'PATCH',
      body: { passwordActual: actual.value, passwordNueva: nueva.value },
    })
    mostrarToast('Contraseña actualizada')
    cerrar()
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    guardando.value = false
  }
}

function centrar(evento) {
  setTimeout(() => evento.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)
}
</script>

<template>
  <button
    v-if="!abierto"
    type="button"
    class="boton boton-secundario boton-suelto"
    @click="abierto = true"
  >
    Cambiar mi contraseña
  </button>
  <form v-else class="formulario tarjeta bloque-password" @submit.prevent="guardar" @focusin="centrar">
    <label class="campo">
      <span>Contraseña actual</span>
      <input
        v-model="actual"
        :type="verPassword ? 'text' : 'password'"
        maxlength="100"
        autocomplete="current-password"
        required
      >
    </label>
    <label class="campo">
      <span>Contraseña nueva</span>
      <div class="campo-con-boton">
        <input
          v-model="nueva"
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
    </label>
    <label class="campo">
      <span>Confirmar contraseña nueva</span>
      <input
        v-model="confirmacion"
        :type="verPassword ? 'text' : 'password'"
        minlength="8"
        maxlength="100"
        autocomplete="new-password"
        required
      >
      <em v-if="noCoinciden">Las contraseñas no coinciden.</em>
    </label>
    <div class="acciones acciones-formulario">
      <button type="button" class="boton boton-secundario" @click="cerrar">Cancelar</button>
      <button type="submit" class="boton boton-principal" :disabled="!valido || guardando || !enLinea">
        {{ guardando ? 'Guardando…' : 'Guardar' }}
      </button>
    </div>
  </form>
</template>
