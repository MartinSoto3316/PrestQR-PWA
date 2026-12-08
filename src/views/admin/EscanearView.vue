<script setup>
// Flujo central de PrestQR: escanear el QR de un equipo y, según lo que diga la API
// (accionPermitida), registrar el préstamo o confirmar la devolución.
// La app no decide qué se puede hacer: solo muestra la acción que indica la API.
// Sin conexión, la única acción posible es devolver: el préstamo activo se busca en la copia
// guardada en el celular (useDevolucionesPendientes, D-A6).
import { onMounted, ref } from 'vue'
import { api } from '@/services/api'
import {
  actualizarPrestamosActivos, buscarPrestamoGuardado, devolucionPendiente,
} from '@/composables/useDevolucionesPendientes'
import { formatearFechaHora } from '@/utils/fechas'
import AppIcono from '@/components/AppIcono.vue'
import FotoApi from '@/components/FotoApi.vue'
import EscanerQr from '@/components/EscanerQr.vue'
import FormularioPrestamo from '@/components/FormularioPrestamo.vue'
import ConfirmarDevolucion from '@/components/ConfirmarDevolucion.vue'

// escaneando → cargando → resultado | pendiente | error
const estado = ref('escaneando')
const resultado = ref(null)
const pendiente = ref(null)
const error = ref('')

// Con red, se guarda una copia de los préstamos activos por si después se escanea sin red.
onMounted(actualizarPrestamosActivos)

function mostrar(datos) {
  resultado.value = datos
  estado.value = 'resultado'
}

// El equipo ya tiene una devolución guardada que no se ha enviado: no se ofrece devolverlo otra vez.
function mostrarPendiente(devolucion) {
  if (!devolucion) return false
  pendiente.value = devolucion
  estado.value = 'pendiente'
  return true
}

async function buscar(codigo) {
  estado.value = 'cargando'
  error.value = ''
  pendiente.value = null
  if (mostrarPendiente(devolucionPendiente({ codigo }))) return

  // Sin red, primero la copia de préstamos activos: la caché de /equipos/qr puede ser de antes del préstamo.
  const guardado = navigator.onLine ? null : buscarPrestamoGuardado(codigo)
  if (guardado) return mostrar(guardado)

  try {
    const datos = await api(`/equipos/qr/${encodeURIComponent(codigo)}`)
    if (mostrarPendiente(devolucionPendiente({ prestamoId: datos.prestamoActivo?.id }))) return
    mostrar(datos)
  } catch (e) {
    // status 0: no hubo respuesta (sin red o mala señal).
    const respaldo = e.status === 0 ? buscarPrestamoGuardado(codigo) : null
    if (respaldo) return mostrar(respaldo)
    error.value = e.status === 0
      ? 'Sin conexión, y este equipo no aparece como prestado en los datos guardados del celular. Para prestar se necesita conexión.'
      : e.message
    estado.value = 'error'
  }
}

// Volver a la cámara. También se usa después de prestar o devolver: así el siguiente equipo
// se escanea de inmediato (el aviso de éxito lo muestra cada formulario).
function escanearOtro() {
  resultado.value = null
  pendiente.value = null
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

      <template v-else-if="estado === 'pendiente'">
        <div class="tarjeta equipo-resumen">
          <div>
            <strong>{{ pendiente.equipoNombre }}</strong>
            <span class="texto-suave">{{ pendiente.equipoCodigoQr }}</span>
          </div>
          <span class="etiqueta por-enviar">Por enviar</span>
        </div>
        <div class="mensaje">
          La devolución de {{ pendiente.alumnoNombre }} se guardó el {{ formatearFechaHora(pendiente.fechaDevolucion) }}.
          Se enviará en cuanto haya conexión.
        </div>
      </template>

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
        <p v-if="resultado.sinConexion" class="aviso texto-centro">
          Datos guardados en el celular: se confirmarán con el servidor al volver la red.
        </p>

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
