<script setup>
// Lector de QR con la cámara trasera + captura manual del código.
// Emite "codigo" con el texto normalizado (sin espacios y en mayúsculas), por ejemplo "LAP-001".
// La cámara se apaga sola cuando el componente se desmonta (al mostrar el resultado o al salir de la pantalla).
import { ref } from 'vue'
import { QrcodeStream } from 'vue-qrcode-reader'
import { avisarLectura } from '@/utils/avisoLectura'

const emit = defineEmits(['codigo'])

const pausado = ref(false)
const camaraLista = ref(false)
const errorCamara = ref('')
const codigoManual = ref('')

// Cámara trasera: es la que se usa para apuntar al QR pegado en el equipo.
const restricciones = { facingMode: 'environment' }

function normalizar(texto) {
  return texto.trim().toUpperCase()
}

function alDetectar(codigos) {
  const texto = normalizar(codigos[0]?.rawValue ?? '')
  if (!texto || pausado.value) return
  // Se pausa al primer código para que un mismo QR no se procese dos veces.
  pausado.value = true
  // Ding y vibración: confirma la lectura sin tener que mirar la pantalla. Al escribir el código a mano no suena.
  avisarLectura()
  emit('codigo', texto)
}

function buscarManual() {
  const texto = normalizar(codigoManual.value)
  if (!texto) return
  emit('codigo', texto)
}

const mensajesCamara = {
  NotAllowedError: 'No se dio permiso para usar la cámara. Puedes escribir el código abajo.',
  NotFoundError: 'Este dispositivo no tiene cámara. Escribe el código abajo.',
  NotReadableError: 'La cámara está ocupada por otra aplicación. Ciérrala e intenta de nuevo.',
  OverconstrainedError: 'No se encontró una cámara compatible. Escribe el código abajo.',
  InsecureContextError: 'La cámara solo funciona con HTTPS. Escribe el código abajo.',
  StreamApiNotSupportedError: 'Este navegador no permite usar la cámara. Escribe el código abajo.',
}

function alFallar(error) {
  errorCamara.value = mensajesCamara[error.name] ?? `No se pudo abrir la cámara (${error.name ?? error.message}).`
}
</script>

<template>
  <div class="escaner">
    <div v-if="!errorCamara" class="camara">
      <QrcodeStream
        :constraints="restricciones"
        :paused="pausado"
        :formats="['qr_code']"
        @detect="alDetectar"
        @camera-on="camaraLista = true"
        @error="alFallar"
      >
        <div v-if="camaraLista" class="visor-linea" />
        <div v-else class="camara-cargando">Abriendo la cámara…</div>
      </QrcodeStream>
    </div>
    <div v-else class="mensaje error">{{ errorCamara }}</div>

    <p v-if="!errorCamara" class="texto-suave texto-centro">Apunta la cámara al código QR del equipo.</p>

    <form class="codigo-manual" @submit.prevent="buscarManual">
      <label class="visualmente-oculto" for="codigo-manual">Código del equipo</label>
      <input
        id="codigo-manual"
        v-model="codigoManual"
        type="text"
        placeholder="O escribe el código: LAP-001"
        enterkeyhint="search"
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        maxlength="50"
      >
      <button type="submit" class="boton boton-principal" :disabled="!codigoManual.trim()">Buscar</button>
    </form>
  </div>
</template>
