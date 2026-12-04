<script setup>
// Flujo central de PrestQR: escanear el QR de un equipo y, según lo que diga la API
// (accionPermitida), registrar el préstamo o confirmar la devolución.
// La app no decide qué se puede hacer: solo muestra la acción que indica la API.
import { ref } from 'vue'
import { api } from '@/services/api'
import AppIcono from '@/components/AppIcono.vue'
import FotoApi from '@/components/FotoApi.vue'
import EscanerQr from '@/components/EscanerQr.vue'
import FormularioPrestamo from '@/components/FormularioPrestamo.vue'
import ConfirmarDevolucion from '@/components/ConfirmarDevolucion.vue'

// escaneando → cargando → resultado | error
const estado = ref('escaneando')
const resultado = ref(null)
const error = ref('')

async function buscar(codigo) {
  estado.value = 'cargando'
  error.value = ''
  try {
    resultado.value = await api(`/equipos/qr/${encodeURIComponent(codigo)}`)
    estado.value = 'resultado'
  } catch (e) {
    error.value = e.message
    estado.value = 'error'
  }
}

// Volver a la cámara. También se usa después de prestar o devolver: así el siguiente equipo
// se escanea de inmediato (el aviso de éxito lo muestra cada formulario).
function escanearOtro() {
  resultado.value = null
  error.value = ''
  estado.value = 'escaneando'
}
</script>

<template>
  <section class="pantalla pantalla-angosta pantalla-escaner">
    <header class="barra">
      <h1><AppIcono nombre="qr" /> Escanear equipo</h1>
    </header>

    <!-- El escáner solo existe en este estado: al cambiar de estado o de pantalla se apaga la cámara. -->
    <EscanerQr v-if="estado === 'escaneando'" @codigo="buscar" />

    <div v-else-if="estado === 'cargando'" class="mensaje">Cargando…</div>

    <template v-else>
      <div v-if="estado === 'error'" class="mensaje error">{{ error }}</div>

      <template v-else>
        <!-- La foto ayuda a confirmar que el QR escaneado es del equipo que se tiene en la mano. -->
        <div v-if="resultado.equipo.fotoActualizadaEn" class="foto-escaneo">
          <FotoApi
            :ruta="`/equipos/${resultado.equipo.id}/foto`"
            :version="resultado.equipo.fotoActualizadaEn"
            :alt="`Foto de ${resultado.equipo.nombre}`"
          />
        </div>
        <div class="tarjeta equipo-resumen">
          <div>
            <strong>{{ resultado.equipo.nombre }}</strong>
            <span class="texto-suave">
              {{ resultado.equipo.codigoQr }}<template v-if="resultado.equipo.modelo"> · {{ resultado.equipo.modelo }}</template>
            </span>
          </div>
          <span class="etiqueta" :class="resultado.equipo.estado">
            {{ resultado.equipo.estado === 'disponible' ? 'Disponible' : 'Prestado' }}
          </span>
        </div>

        <FormularioPrestamo
          v-if="resultado.accionPermitida === 'prestar'"
          :equipo="resultado.equipo"
          @registrado="escanearOtro"
        />
        <ConfirmarDevolucion
          v-else-if="resultado.accionPermitida === 'devolver' && resultado.prestamoActivo"
          :prestamo="resultado.prestamoActivo"
          @devuelto="escanearOtro"
        />
      </template>

      <!-- Abajo, en la zona del pulgar -->
      <button type="button" class="boton boton-secundario boton-con-icono escanear-otro" @click="escanearOtro">
        <AppIcono nombre="qr" /> Escanear otro
      </button>
    </template>
  </section>
</template>
