<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { formatearFechaHora } from '@/utils/fechas'
import EditorFoto from '@/components/EditorFoto.vue'
import AppIcono from '@/components/AppIcono.vue'
import ControlNotificaciones from '@/components/ControlNotificaciones.vue'
import CambiarPassword from '@/components/CambiarPassword.vue'

const auth = useAuthStore()
const router = useRouter()
const { mostrarToast } = useToast()

// Se muestra al instante lo guardado en la sesión y se actualiza con GET /auth/me
// (si el administrador cambió el nombre o el correo, aquí se ve el dato nuevo).
const usuario = ref(auth.usuario)
const saliendo = ref(false)

onMounted(async () => {
  try {
    usuario.value = await api('/auth/me')
    auth.actualizarUsuario(usuario.value)
  } catch (e) {
    // Sin conexión se queda con los datos de la sesión. Un 401 (cuenta desactivada) ya cierra la sesión en api.js.
    if (e.status !== 0) mostrarToast(e.message, true)
  }
})

function cambiarFoto(version) {
  usuario.value = { ...usuario.value, fotoActualizadaEn: version }
  auth.actualizarUsuario({ fotoActualizadaEn: version })
}

async function salir() {
  if (!window.confirm('¿Cerrar sesión en este dispositivo?')) return
  saliendo.value = true
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}
</script>

<template>
  <section class="pantalla pantalla-angosta">
    <header class="barra">
      <h1>
        <!-- El admin llega desde el Dashboard (no tiene pestaña de perfil): se le da cómo regresar. -->
        <RouterLink v-if="auth.esAdmin" :to="{ name: 'dashboard' }" class="volver" aria-label="Volver"><AppIcono nombre="atras" /></RouterLink>
        <AppIcono v-else nombre="usuario" />
        {{ auth.esAdmin ? 'Mi perfil' : 'Perfil' }}
      </h1>
    </header>

    <!-- Mismo diseño que el detalle del alumno: foto y nombre al centro, datos en tarjetas
         y las acciones a lo ancho de la columna. -->
    <div class="perfil">
      <EditorFoto
        forma="circulo"
        ruta="/auth/foto"
        :nombre="usuario?.nombre"
        :version="usuario?.fotoActualizadaEn ?? null"
        menu-al-tocar
        @cambio="cambiarFoto"
      />
      <strong>{{ usuario?.nombre }}</strong>
      <span class="texto-suave">{{ auth.esAdmin ? 'Administrador' : 'Alumno' }}</span>
    </div>

    <div class="datos">
      <div class="dato"><span>Correo</span><strong class="texto-cortado">{{ usuario?.email }}</strong></div>
      <div class="dato"><span>Sesión válida hasta</span><strong>{{ formatearFechaHora(auth.expiraEn) }}</strong></div>
    </div>

    <CambiarPassword />

    <!-- Las notificaciones push solo son para el alumno. -->
    <template v-if="!auth.esAdmin">
      <div class="titulo-seccion"><h2>Avisos en este celular</h2></div>
      <ControlNotificaciones />
    </template>

    <p class="aviso">
      <template v-if="auth.esAdmin">
        Tu nombre y correo se cambian directamente en la base de datos (tabla usuarios).
      </template>
      <template v-else>
        ¿Algún dato es incorrecto u olvidaste tu contraseña? Acude con el encargado del laboratorio para que lo corrija.
      </template>
    </p>

    <button type="button" class="boton boton-peligro boton-con-icono" :disabled="saliendo" @click="salir">
      <AppIcono nombre="salir" /> {{ saliendo ? 'Cerrando sesión…' : 'Cerrar sesión' }}
    </button>
  </section>
</template>
