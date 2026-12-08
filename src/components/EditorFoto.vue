<script setup>
// Foto con sus botones: tomar con la cámara, elegir de la galería y quitar.
// Se usa en el detalle y el alta de equipos, en el detalle del alumno (admin) y en el perfil propio.
//
// Normal: sube la foto en cuanto se elige (PUT {ruta}) y emite 'cambio' con la versión nueva (o null al quitarla).
// diferido: todavía no hay a dónde subirla (equipo que se está dando de alta). Solo emite 'seleccion'
//           con { foto, miniatura } y el formulario la sube después de crear el equipo.
// menuAlTocar: los botones no se ven; la foto es un botón (con un ícono de cámara) que abre un menú
//              flotante con las opciones. Se cierra al elegir, al tocar fuera o con Esc.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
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
  menuAlTocar: { type: Boolean, default: false }, // las opciones aparecen al tocar la foto
})
const emit = defineEmits(['cambio', 'seleccion'])

const { mostrarToast } = useToast()
const { enLinea } = useConexion()

const raiz = ref(null)
const botonFoto = ref(null)
const inputCamara = ref(null)
const inputGaleria = ref(null)
const ocupado = ref(false)
const menuAbierto = ref(false)
// Vista previa local en modo diferido (la foto todavía no está en la API).
const vistaPrevia = ref(null)

const tieneFoto = computed(() => (props.diferido ? Boolean(vistaPrevia.value) : Boolean(props.version)))
const bloqueado = computed(() => ocupado.value || (!props.diferido && !enLinea.value))
const botonesVisibles = computed(() => !props.menuAlTocar || menuAbierto.value)

function soltarVistaPrevia() {
  if (vistaPrevia.value) URL.revokeObjectURL(vistaPrevia.value)
  vistaPrevia.value = null
}

// ---------- Menú que se abre al tocar la foto ----------
function cerrarMenu({ enfocarFoto = false } = {}) {
  menuAbierto.value = false
  if (enfocarFoto) botonFoto.value?.focus()
}
function alternarMenu() {
  if (props.menuAlTocar && !bloqueado.value) menuAbierto.value = !menuAbierto.value
}
const alTocarFuera = (evento) => {
  if (!raiz.value?.contains(evento.target)) cerrarMenu()
}
const alPresionarTecla = (evento) => {
  if (evento.key === 'Escape') cerrarMenu({ enfocarFoto: true })
}
// Los escuchas del documento solo existen mientras el menú está abierto.
watch(menuAbierto, (abierto) => {
  const accion = abierto ? 'addEventListener' : 'removeEventListener'
  document[accion]('pointerdown', alTocarFuera)
  document[accion]('keydown', alPresionarTecla)
})
// Si se pierde la conexión con el menú abierto, se cierra (las opciones quedarían desactivadas).
watch(bloqueado, (si) => si && cerrarMenu())

onBeforeUnmount(() => {
  soltarVistaPrevia()
  cerrarMenu()
})

// ---------- Opciones ----------
function abrirSelector(input) {
  cerrarMenu()
  input.click()
}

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
  cerrarMenu()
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
  <div ref="raiz" class="editor-foto" :class="[`editor-${forma}`, { 'foto-con-menu': menuAlTocar }]">
    <!-- Con menú, la foto es un botón; sin menú, este contenedor no existe para el diseño (display: contents). -->
    <component
      :is="menuAlTocar ? 'button' : 'div'"
      ref="botonFoto"
      class="foto"
      v-bind="menuAlTocar ? {
        type: 'button',
        disabled: bloqueado,
        'aria-haspopup': 'menu',
        'aria-expanded': String(menuAbierto),
        'aria-label': tieneFoto ? 'Cambiar o quitar la foto' : 'Agregar foto',
        title: enLinea || diferido ? 'Toca para cambiar la foto' : 'Sin conexión: no se puede cambiar la foto',
      } : {}"
      @click="alternarMenu"
    >
      <div class="marco" :aria-busy="ocupado">
        <img v-if="diferido && vistaPrevia" :src="vistaPrevia" alt="Vista previa de la foto" class="vista-previa">
        <FotoApi v-else-if="!diferido" :ruta="ruta" :version="version" alt="Foto">
          <span v-if="forma === 'circulo'" class="sin-foto iniciales">{{ iniciales(nombre) }}</span>
          <span v-else class="sin-foto"><AppIcono nombre="equipo" /><small>Sin foto</small></span>
        </FotoApi>
        <span v-else class="sin-foto"><AppIcono nombre="equipo" /><small>Sin foto</small></span>
        <span v-if="ocupado" class="procesando">Procesando…</span>
      </div>
      <span v-if="menuAlTocar && !ocupado" class="insignia" aria-hidden="true"><AppIcono nombre="camara" /></span>
    </component>

    <div v-show="botonesVisibles" class="botones" :role="menuAlTocar ? 'menu' : undefined">
      <button
        v-if="camara"
        type="button"
        class="boton boton-secundario"
        :role="menuAlTocar ? 'menuitem' : undefined"
        :disabled="bloqueado"
        @click="abrirSelector(inputCamara)"
      >
        Tomar foto
      </button>
      <button
        type="button"
        class="boton boton-secundario"
        :role="menuAlTocar ? 'menuitem' : undefined"
        :disabled="bloqueado"
        @click="abrirSelector(inputGaleria)"
      >
        {{ camara ? 'Elegir de la galería' : tieneFoto ? 'Cambiar foto' : 'Subir foto' }}
      </button>
      <button
        v-if="tieneFoto"
        type="button"
        class="boton boton-secundario quitar"
        :role="menuAlTocar ? 'menuitem' : undefined"
        :disabled="bloqueado"
        @click="quitar"
      >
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
/* Sin menú, el contenedor de la foto no afecta el diseño: el marco se acomoda como siempre. */
div.foto {
  display: contents;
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

/* ---------- Opciones al tocar la foto ---------- */
.foto-con-menu {
  position: relative;
}
button.foto {
  position: relative;
  display: block;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  cursor: pointer;
  border-radius: 50%;
}
.editor-rectangulo button.foto {
  width: 100%;
  max-width: 420px;
  border-radius: 14px;
}
button.foto:disabled {
  cursor: not-allowed;
}
button.foto:hover:not(:disabled) .marco {
  filter: brightness(0.92);
}
button.foto:focus-visible {
  outline: 3px solid var(--acento);
  outline-offset: 3px;
}
/* Ícono de cámara en la esquina: indica que la foto se puede cambiar. */
.insignia {
  position: absolute;
  right: 0;
  bottom: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background-color: var(--acento);
  border: 3px solid var(--app);
  color: #ffffff;
}
.editor-rectangulo .insignia {
  right: 10px;
  bottom: 10px;
}
.insignia :deep(.icono) {
  width: 16px;
  height: 16px;
}
button.foto:disabled .insignia {
  background-color: var(--texto-suave);
}
/* Menú flotante debajo de la foto, sin empujar el resto de la pantalla. */
.foto-con-menu .botones {
  position: absolute;
  top: calc(100% + 4px);
  left: 50%;
  z-index: 20;
  transform: translateX(-50%);
  flex-direction: column;
  flex-wrap: nowrap;
  width: 230px;
  padding: 8px;
  background-color: var(--tarjeta);
  border: 1px solid var(--borde);
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(19, 35, 63, 0.16);
}
.foto-con-menu .botones .boton {
  padding: 12px;
}
</style>
