<script setup>
// Foto con sus botones: tomar con la cámara, elegir de la galería y quitar.
// Se usa en el detalle y el alta de equipos, en el detalle del alumno (admin) y en el perfil propio.
//
// Normal: sube la foto en cuanto se elige (PUT {ruta}) y emite 'cambio' con la versión nueva (o null al quitarla).
// diferido: todavía no hay a dónde subirla (equipo que se está dando de alta). Solo emite 'seleccion'
//           con { foto, miniatura } y el formulario la sube después de crear el equipo.
import { computed, onBeforeUnmount, ref } from 'vue'
import { api } from '@/services/api'
import { useToast } from '@/composables/useToast'
import { useConexion } from '@/composables/useConexion'
import { precargarFoto, urlFoto } from '@/composables/useFoto'
import { formularioFoto, prepararFoto } from '@/utils/imagenes'
import { iniciales } from '@/utils/texto'
import AppIcono from './AppIcono.vue'
import FotoApi from './FotoApi.vue'

const props = defineProps({
  ruta: { type: String, default: null },         // '/equipos/5/foto', '/alumnos/3/foto' o '/auth/foto'
  version: { type: String, default: null },      // fotoActualizadaEn actual; null = sin foto
  camara: { type: Boolean, default: false },     // muestra "Tomar foto" (abre la cámara trasera en el celular)
  forma: { type: String, default: 'rectangulo' }, // 'rectangulo' (equipos) o 'circulo' (perfiles)
  nombre: { type: String, default: '' },         // para las iniciales cuando un perfil no tiene foto
  diferido: { type: Boolean, default: false },
})
const emit = defineEmits(['cambio', 'seleccion'])

const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const inputCamara = ref(null)
const inputGaleria = ref(null)
const ocupado = ref(false)
// Vista previa local en modo diferido (la foto todavía no está en la API).
const vistaPrevia = ref(null)

const tieneFoto = computed(() => (props.diferido ? Boolean(vistaPrevia.value) : Boolean(props.version)))
const bloqueado = computed(() => ocupado.value || (!props.diferido && !enLinea.value))

function soltarVistaPrevia() {
  if (vistaPrevia.value) URL.revokeObjectURL(vistaPrevia.value)
  vistaPrevia.value = null
}
onBeforeUnmount(soltarVistaPrevia)

async function alElegir(evento) {
  const archivo = evento.target.files?.[0]
  evento.target.value = '' // permite volver a elegir el mismo archivo
  if (!archivo) return

  ocupado.value = true
  try {
    const preparada = await prepararFoto(archivo)

    if (props.diferido) {
      soltarVistaPrevia()
      vistaPrevia.value = URL.createObjectURL(preparada.foto)
      emit('seleccion', preparada)
      return
    }

    const { fotoActualizadaEn } = await api(props.ruta, { method: 'PUT', body: formularioFoto(preparada) })
    precargarFoto(urlFoto(props.ruta, fotoActualizadaEn), preparada.foto)
    precargarFoto(urlFoto(props.ruta, fotoActualizadaEn, true), preparada.miniatura)
    emit('cambio', fotoActualizadaEn)
    mostrarToast('Foto guardada')
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    ocupado.value = false
  }
}

async function quitar() {
  if (props.diferido) {
    soltarVistaPrevia()
    emit('seleccion', null)
    return
  }
  if (!window.confirm('¿Quitar la foto?')) return

  ocupado.value = true
  try {
    await api(props.ruta, { method: 'DELETE' })
    emit('cambio', null)
    mostrarToast('Foto eliminada')
  } catch (e) {
    mostrarToast(e.message, true)
  } finally {
    ocupado.value = false
  }
}
</script>

<template>
  <div class="editor-foto" :class="`editor-${forma}`">
    <div class="marco" :aria-busy="ocupado">
      <img v-if="diferido && vistaPrevia" :src="vistaPrevia" alt="Vista previa de la foto" class="vista-previa">
      <FotoApi v-else-if="!diferido" :ruta="ruta" :version="version" alt="Foto">
        <span v-if="forma === 'circulo'" class="sin-foto iniciales">{{ iniciales(nombre) }}</span>
        <span v-else class="sin-foto"><AppIcono nombre="equipo" /><small>Sin foto</small></span>
      </FotoApi>
      <span v-else class="sin-foto"><AppIcono nombre="equipo" /><small>Sin foto</small></span>
      <span v-if="ocupado" class="procesando">Procesando…</span>
    </div>

    <div class="botones">
      <button
        v-if="camara"
        type="button"
        class="boton boton-secundario"
        :disabled="bloqueado"
        @click="inputCamara.click()"
      >
        Tomar foto
      </button>
      <button type="button" class="boton boton-secundario" :disabled="bloqueado" @click="inputGaleria.click()">
        {{ camara ? 'Elegir de la galería' : tieneFoto ? 'Cambiar foto' : 'Subir foto' }}
      </button>
      <button v-if="tieneFoto" type="button" class="boton boton-secundario quitar" :disabled="bloqueado" @click="quitar">
        Quitar foto
      </button>
    </div>

    <!-- capture="environment": en el celular abre directo la cámara trasera. Sin capture: galería o archivos. -->
    <input ref="inputCamara" type="file" accept="image/*" capture="environment" hidden @change="alElegir">
    <input ref="inputGaleria" type="file" accept="image/*" hidden @change="alElegir">
  </div>
</template>

<style scoped>
.editor-foto {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}
.marco {
  position: relative;
  overflow: hidden;
  background-color: var(--acento-fondo);
  border: 1px solid var(--borde);
  color: var(--acento);
}
.editor-rectangulo .marco {
  width: 100%;
  max-width: 420px;
  aspect-ratio: 4 / 3;
  border-radius: 14px;
}
.editor-circulo .marco {
  width: 112px;
  height: 112px;
  border-radius: 50%;
}
.vista-previa {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.sin-foto {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--texto-suave);
}
.sin-foto.iniciales {
  color: var(--acento);
  font-weight: 700;
  font-size: 36px;
}
.procesando {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.75);
  color: var(--texto);
  font-weight: 600;
}
.botones {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.quitar {
  color: var(--rojo);
}
</style>
