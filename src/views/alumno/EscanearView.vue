<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { QrcodeStream } from 'vue-qrcode-reader'
import { api } from '@/services/api'
import { useRouter } from 'vue-router'
import { useToast } from '@/composables/useToast'
import AppIcono from '@/components/AppIcono.vue'

const router = useRouter()
const toast = useToast()

const camaraActiva = ref(true)
const cargando = ref(false)
const error = ref('')
const codigoManual = ref('')

// Datos del equipo escaneado
const equipo = ref(null)
const prestamoActivo = ref(null)

// Manejo de errores de la cámara
const errorCamara = ref('')

const alDetectar = async (detectedCodes) => {
  if (!detectedCodes.length || cargando.value) return
  
  // Pausamos la cámara y buscamos el equipo
  camaraActiva.value = false
  const codigo = detectedCodes[0].rawValue.trim().toUpperCase()
  await buscarEquipo(codigo)
}

const buscarEquipo = async (codigo) => {
  if (!codigo) return
  try {
    cargando.value = true
    error.value = ''
    equipo.value = null
    prestamoActivo.value = null
    
    // Llamada real a la API
    const data = await api(`/equipos/qr/${encodeURIComponent(codigo)}`)
    equipo.value = data.equipo
    prestamoActivo.value = data.prestamoActivo || null
  } catch (e) {
    error.value = e?.status === 404 
      ? `No se encontró ningún equipo con el código "${codigo}".` 
      : (e?.message || 'Error al conectar con el servidor.')
    toast.error('Error al buscar el equipo')
  } finally {
    cargando.value = false
  }
}

const escanearOtro = () => {
  equipo.value = null
  prestamoActivo.value = null
  error.value = ''
  codigoManual.value = ''
  camaraActiva.value = true
}

const alFallarCamara = (err) => {
  if (err.name === 'NotAllowedError') {
    errorCamara.value = 'Permiso de cámara denegado. Usa la captura manual.'
  } else if (err.name === 'NotFoundError') {
    errorCamara.value = 'No se encontró ninguna cámara en este dispositivo.'
  } else {
    errorCamara.value = 'No se pudo iniciar la cámara.'
  }
  camaraActiva.value = false
}

onUnmounted(() => {
  camaraActiva.value = false
})
</script>

<template>
  <section class="pantalla es-raiz">
    <header class="barra">
      <h1><AppIcono nombre="qr" /> Escanear Equipo</h1>
    </header>

    <!-- MODO 1: Escaneando -->
    <div v-if="camaraActiva && !equipo" class="es-camara-contenedor">
      <div class="es-camara">
        <QrcodeStream @detect="alDetectar" @error="alFallarCamara" :constraints="{ facingMode: 'environment' }" />
        <div class="es-mira">
          <div class="es-mira-esquina sup-izq"></div>
          <div class="es-mira-esquina sup-der"></div>
          <div class="es-mira-esquina inf-izq"></div>
          <div class="es-mira-esquina inf-der"></div>
        </div>
      </div>
      <p class="es-instruccion">Apunta la cámara al código QR del equipo.</p>
    </div>

    <!-- Manejo de error de cámara -->
    <div v-if="errorCamara && !equipo" class="es-error-camara">
      <p>{{ errorCamara }}</p>
    </div>

    <!-- MODO 2: Captura Manual (Siempre visible si no hay equipo) -->
    <div v-if="!equipo && !cargando" class="es-manual">
      <p class="es-o">O escribe el código manualmente:</p>
      <div class="es-input-grupo">
        <input 
          v-model="codigoManual" 
          type="text" 
          placeholder="Ej. LAP-001" 
          @keyup.enter="buscarEquipo(codigoManual)"
          class="es-input"
        />
        <button class="es-btn-buscar" @click="buscarEquipo(codigoManual)" :disabled="!codigoManual">
          Buscar
        </button>
      </div>
    </div>

    <!-- Estado de carga -->
    <div v-if="cargando" class="es-cargando">
      <div class="spinner"></div>
      <p>Buscando equipo...</p>
    </div>

    <!-- Error de búsqueda -->
    <div v-if="error && !cargando" class="es-error-busqueda">
      <p>{{ error }}</p>
      <button class="es-btn-secundario" @click="escanearOtro">Intentar de nuevo</button>
    </div>

    <!-- MODO 3: Resultado del escaneo -->
    <div v-if="equipo && !cargando" class="es-resultado">
      <div class="es-tarjeta">
        <div class="es-tarjeta-cabecera">
          <span class="es-codigo">{{ equipo.codigo }}</span>
          <span class="es-estado" :class="equipo.estado === 'Disponible' ? 'es-verde' : 'es-rojo'">
            {{ equipo.estado }}
          </span>
        </div>
        
        <h2 class="es-nombre">{{ equipo.nombre }}</h2>
        <p class="es-modelo">Modelo: {{ equipo.modelo || 'No especificado' }}</p>

        <!-- Si está prestado, mostrar a quién -->
        <div v-if="equipo.estado === 'Prestado' && prestamoActivo" class="es-prestado-info">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <div>
            <span class="es-prestado-label">Prestado a:</span>
            <span class="es-prestado-nombre">{{ prestamoActivo.alumno?.nombre || 'Alumno desconocido' }}</span>
            <span class="es-prestado-fecha">Hasta el {{ prestamoActivo.fechaLimite }}</span>
          </div>
        </div>

        <!-- Mensaje de acción para el alumno -->
        <div class="es-accion" :class="equipo.estado === 'Disponible' ? 'es-accion-ok' : 'es-accion-info'">
          <p v-if="equipo.estado === 'Disponible'">
            ✅ Este equipo está disponible. Acude al encargado del laboratorio para solicitarlo.
          </p>
          <p v-else>
            ℹ️ Este equipo ya está prestado. Vuelve a intentarlo cuando esté disponible.
          </p>
        </div>
      </div>

      <button class="es-btn-principal" @click="escanearOtro">
        <AppIcono nombre="qr" /> Escanear otro equipo
      </button>
    </div>
  </section>
</template>

<style scoped>
.es-raiz {
  --es-azul: #1b4aa6;
  --es-verde: #14a37f;
  --es-rojo: #d93a4a;
  --es-gris: #5b6b82;
  --es-linea: #dbe4f1;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Cámara */
.es-camara-contenedor { display: flex; flex-direction: column; gap: 12px; align-items: center; }
.es-camara { position: relative; width: 100%; max-width: 400px; aspect-ratio: 1; border-radius: 20px; overflow: hidden; background: #000; }
.es-camara :deep(video) { width: 100%; height: 100%; object-fit: cover; }
.es-mira { position: absolute; inset: 15%; pointer-events: none; }
.es-mira-esquina { position: absolute; width: 30px; height: 30px; border: 4px solid #fff; border-radius: 4px; }
.sup-izq { top: 0; left: 0; border-right: 0; border-bottom: 0; }
.sup-der { top: 0; right: 0; border-left: 0; border-bottom: 0; }
.inf-izq { bottom: 0; left: 0; border-right: 0; border-top: 0; }
.inf-der { bottom: 0; right: 0; border-left: 0; border-top: 0; }
.es-instruccion { text-align: center; color: var(--es-gris); font-size: 0.9rem; }

/* Manual */
.es-manual { text-align: center; }
.es-o { color: var(--es-gris); font-size: 0.85rem; margin-bottom: 8px; }
.es-input-grupo { display: flex; gap: 8px; }
.es-input { flex: 1; padding: 12px 16px; border: 1px solid var(--es-linea); border-radius: 12px; font-size: 1rem; text-transform: uppercase; }
.es-btn-buscar { padding: 12px 20px; background: var(--es-azul); color: #fff; border: none; border-radius: 12px; font-weight: 600; cursor: pointer; }
.es-btn-buscar:disabled { opacity: 0.5; }

/* Cargando */
.es-cargando { display: flex; flex-direction: column; align-items: center; padding: 40px 0; color: var(--es-gris); }
.spinner { width: 40px; height: 40px; border: 4px solid var(--es-linea); border-top-color: var(--es-azul); border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 12px; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Errores */
.es-error-camara, .es-error-busqueda { background: #fdecee; border-left: 4px solid var(--es-rojo); padding: 16px; border-radius: 10px; color: #b91c1c; font-size: 0.9rem; text-align: center; }
.es-btn-secundario { margin-top: 12px; padding: 8px 16px; background: #fff; border: 1px solid var(--es-rojo); color: var(--es-rojo); border-radius: 8px; font-weight: 600; cursor: pointer; }

/* Resultado */
.es-resultado { display: flex; flex-direction: column; gap: 16px; }
.es-tarjeta { background: #fff; border: 1px solid var(--es-linea); border-radius: 20px; padding: 24px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
.es-tarjeta-cabecera { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.es-codigo { font-size: 0.9rem; font-weight: 700; background: #eef2f7; padding: 4px 10px; border-radius: 6px; color: var(--es-gris); }
.es-estado { font-size: 0.8rem; font-weight: 700; padding: 4px 10px; border-radius: 99px; }
.es-verde { background: #ecfdf5; color: var(--es-verde); }
.es-rojo { background: #fdecee; color: var(--es-rojo); }
.es-nombre { margin: 0 0 8px 0; font-size: 1.5rem; font-weight: 800; color: #0f2342; }
.es-modelo { margin: 0 0 20px 0; color: var(--es-gris); font-size: 0.95rem; }

.es-prestado-info { display: flex; gap: 12px; align-items: flex-start; background: #f8fafc; padding: 16px; border-radius: 12px; margin-bottom: 20px; color: var(--es-gris); }
.es-prestado-label { display: block; font-size: 0.8rem; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; }
.es-prestado-nombre { display: block; font-size: 1rem; font-weight: 700; color: #0f2342; margin-top: 2px; }
.es-prestado-fecha { display: block; font-size: 0.85rem; margin-top: 4px; }

.es-accion { padding: 16px; border-radius: 12px; font-size: 0.95rem; line-height: 1.5; font-weight: 500; }
.es-accion-ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
.es-accion-info { background: #f0f9ff; color: #075985; border: 1px solid #bae6fd; }

.es-btn-principal { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 16px; background: var(--es-azul); color: #fff; border: none; border-radius: 14px; font-size: 1rem; font-weight: 700; cursor: pointer; transition: background 0.2s; }
.es-btn-principal:hover { background: #0f2d6b; }
</style>