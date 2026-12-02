<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { formatearFecha } from '@/utils/fechas'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import AppIcono from '@/components/AppIcono.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

/* ---------- Configuración ---------- */
const DIAS_AVISO_VENCIMIENTO = 2
const DIAS_PRESTAMO_RECIENTE = 3
const DIAS_DEVOLUCION_RECIENTE = 14

const ICONOS = {
  vencido: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'],
  porVencer: ['M12 7v5l3 2', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z'],
  prestado: ['M5 12h14', 'M13 6l6 6-6 6'],
  devuelto: ['M20 6 9 17l-5-5']
}

const cargando = ref(true)
const error = ref('')
const prestamos = ref(null)

// --- ESTADO INTERACTIVO ---
const filtroActivo = ref('todas') // 'todas', 'urgentes', 'recientes'
const leidas = ref(JSON.parse(localStorage.getItem('prestqr_notif_leidas') || '[]'))

async function salir() {
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}

async function cargar() {
  try {
    cargando.value = true
    error.value = ''
    const lista = await api('/mis-prestamos')
    prestamos.value = Array.isArray(lista) ? lista : []
  } catch (e) {
    prestamos.value = null
    error.value = e?.message || 'No se pudo conectar con el servidor.'
    toast.error('Error al cargar tus notificaciones')
  } finally {
    cargando.value = false
  }
}

const aFecha = (valor) => {
  if (!valor) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor))
  const f = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valor)
  if (Number.isNaN(f.getTime())) return null
  f.setHours(0, 0, 0, 0)
  return f
}

const dias = (a, b) => Math.round((a - b) / 86400000)
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const nombreEquipo = (p) => p.equipo?.nombre ?? `Equipo #${p.equipoId}`
const esActivo = (p) => String(p.estado ?? '').toLowerCase() === 'activo'
const esCompletado = (p) => String(p.estado ?? '').toLowerCase() === 'completado'

// Generador de notificaciones
const notificacionesBase = computed(() => {
  if (!prestamos.value) return []
  const hoy = aFecha(new Date())
  const lista = []

  for (const p of prestamos.value) {
    const equipo = nombreEquipo(p)
    const limite = aFecha(p.fechaLimite)
    const prestado = aFecha(p.fechaPrestamo)
    const devuelto = aFecha(p.fechaDevolucion)

    if (esActivo(p) && limite) {
      const faltan = dias(limite, hoy)
      if (faltan < 0) {
        lista.push({
          id: `v-${p.id}`, tipo: 'vencido', urgente: true, orden: faltan, fecha: limite,
          titulo: `${equipo} está vencido`,
          detalle: `Debías devolverlo el ${formatearFecha(p.fechaLimite)}. Llevas ${plural(-faltan, 'día', 'días')} de retraso.`
        })
        continue
      }
      if (faltan <= DIAS_AVISO_VENCIMIENTO) {
        const cuando = faltan === 0 ? 'vence hoy' : faltan === 1 ? 'vence mañana' : `vence en ${faltan} días`
        lista.push({
          id: `x-${p.id}`, tipo: 'porVencer', urgente: true, orden: faltan, fecha: limite,
          titulo: `${equipo} ${cuando}`,
          detalle: `Fecha límite: ${formatearFecha(p.fechaLimite)}. Devuélvelo a tiempo para evitar retraso.`
        })
        continue
      }
    }

    if (esActivo(p) && prestado && dias(hoy, prestado) <= DIAS_PRESTAMO_RECIENTE) {
      lista.push({
        id: `p-${p.id}`, tipo: 'prestado', urgente: false, orden: 0, fecha: prestado,
        titulo: `Préstamo registrado: ${equipo}`,
        detalle: `Lo recibiste el ${formatearFecha(p.fechaPrestamo)}.`
      })
    }

    if (esCompletado(p) && devuelto && dias(hoy, devuelto) <= DIAS_DEVOLUCION_RECIENTE) {
      lista.push({
        id: `d-${p.id}`, tipo: 'devuelto', urgente: false, orden: 0, fecha: devuelto,
        titulo: `Devolución confirmada: ${equipo}`,
        detalle: `Entregado el ${formatearFecha(p.fechaDevolucion)}.`
      })
    }
  }
  // Filtramos las que el usuario ya descartó
  return lista.filter(n => !leidas.value.includes(n.id))
})

const urgentes = computed(() => notificacionesBase.value.filter((n) => n.urgente).sort((a, b) => a.orden - b.orden))
const recientes = computed(() => notificacionesBase.value.filter((n) => !n.urgente).sort((a, b) => b.fecha - a.fecha))

// Notificaciones a mostrar según el tab seleccionado
const notificacionesAMostrar = computed(() => {
  if (filtroActivo.value === 'urgentes') return urgentes.value
  if (filtroActivo.value === 'recientes') return recientes.value
  return [...urgentes.value, ...recientes.value] // 'todas'
})

const cifras = computed(() => [
  { clave: 'vencidos', etiqueta: 'Vencidos', valor: urgentes.value.filter((n) => n.tipo === 'vencido').length, tono: 'rojo' },
  { clave: 'porVencer', etiqueta: 'Por vencer', valor: urgentes.value.filter((n) => n.tipo === 'porVencer').length, tono: 'ambar' },
  { clave: 'recientes', etiqueta: 'Recientes', valor: recientes.value.length, tono: 'azul' }
])

// --- ACCIONES INTERACTIVAS ---
const descartar = (id, event) => {
  event.stopPropagation() // Evita que se ejecute el click de la tarjeta
  leidas.value.push(id)
  localStorage.setItem('prestqr_notif_leidas', JSON.stringify(leidas.value))
  toast.exito('Notificación descartada') // Asumiendo que tienes este método en tu useToast
}

const irAPrestamos = () => {
  router.push({ name: 'mis-prestamos' })
}

onMounted(cargar)
</script>

<template>
  <section class="pantalla nt-raiz" :class="{ 'nt-carga': cargando }" :aria-busy="cargando">
    <header class="barra">
      <h1><AppIcono :nombre="route.meta.icono" /> {{ route.meta.titulo || 'Notificaciones' }}</h1>
      <button type="button" class="boton-icono" title="Cerrar sesión" @click="salir">
        <AppIcono nombre="salir" />
      </button>
    </header>

    <!-- Tarjetas de resumen -->
    <div class="nt-cifras">
      <div v-for="c in cifras" :key="c.clave" class="nt-cifra" :class="c.valor > 0 ? `nt-${c.tono}` : ''">
        <span class="nt-cifra-valor">{{ c.valor }}</span>
        <span class="nt-cifra-etiqueta">{{ c.etiqueta }}</span>
      </div>
    </div>

    <!-- Tabs de filtrado (Interactivo) -->
    <div class="nt-tabs">
      <button :class="{ active: filtroActivo === 'todas' }" @click="filtroActivo = 'todas'">Todas</button>
      <button :class="{ active: filtroActivo === 'urgentes' }" @click="filtroActivo = 'urgentes'">Urgentes</button>
      <button :class="{ active: filtroActivo === 'recientes' }" @click="filtroActivo = 'recientes'">Recientes</button>
    </div>

    <div v-if="error" class="nt-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="cargar">Reintentar</button>
    </div>

    <!-- Estado vacío -->
    <div v-if="!notificacionesAMostrar.length && !error" class="nt-vacio">
      <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <span class="nt-vacio-titulo">{{ cargando ? 'Buscando avisos…' : 'Todo limpio' }}</span>
      <span v-if="!cargando" class="nt-vacio-texto">No tienes notificaciones en esta categoría.</span>
    </div>

    <!-- Lista con Animación -->
    <TransitionGroup v-else name="lista" tag="div" class="nt-grupo">
      <div 
        v-for="n in notificacionesAMostrar" 
        :key="n.id" 
        class="nt-aviso" 
        :class="`nt-t-${n.tipo}`"
        @click="irAPrestamos"
        role="button"
        tabindex="0"
        title="Ver mis préstamos"
      >
        <span class="nt-icono">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path v-for="(d, i) in ICONOS[n.tipo]" :key="i" :d="d" />
          </svg>
        </span>
        
        <div class="nt-aviso-texto">
          <span class="nt-aviso-titulo">{{ n.titulo }}</span>
          <span class="nt-aviso-detalle">{{ n.detalle }}</span>
        </div>
        
        <!-- Botón para descartar -->
        <button class="nt-btn-descartar" @click="descartar(n.id, $event)" title="Descartar notificación">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6 6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    </TransitionGroup>
  </section>
</template>

<style scoped>
.nt-raiz {
  --nt-azul: #1b4aa6;
  --nt-azul-claro: #e8effb;
  --nt-tinta: #0f2342;
  --nt-gris: #5b6b82;
  --nt-linea: #dbe4f1;
  --nt-verde: #14a37f;
  --nt-ambar: #f0a400;
  --nt-rojo: #d93a4a;
  color: var(--nt-tinta);
  display: grid;
  gap: 14px;
  align-content: start;
}

/* Resumen */
.nt-cifras { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.nt-cifra { background: #fff; border: 1px solid var(--nt-linea); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; }
.nt-cifra-valor { font-size: 2rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--nt-gris); }
.nt-cifra-etiqueta { font-size: 0.82rem; color: var(--nt-gris); }
.nt-rojo { background: #fdecee; border-color: #f4c3c9; }
.nt-rojo .nt-cifra-valor { color: var(--nt-rojo); }
.nt-ambar { background: #fff4d9; border-color: #f5dc9b; }
.nt-ambar .nt-cifra-valor { color: #a86f00; }
.nt-azul { background: var(--nt-azul-claro); border-color: #c9d9f4; }
.nt-azul .nt-cifra-valor { color: var(--nt-azul); }

/* Tabs (Filtros) */
.nt-tabs { display: flex; background: #eef2f7; padding: 4px; border-radius: 10px; gap: 4px; }
.nt-tabs button { flex: 1; padding: 8px 0; border: none; background: transparent; font-size: 0.9rem; font-weight: 600; color: var(--nt-gris); border-radius: 8px; cursor: pointer; transition: all 0.2s ease; }
.nt-tabs button.active { background: #fff; color: var(--nt-azul); box-shadow: 0 2px 4px rgba(0,0,0,0.05); }

.nt-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fdecee; border-left: 4px solid var(--nt-rojo); padding: 12px 16px; border-radius: 10px; font-size: 0.9rem; }
.nt-error button { background: var(--nt-rojo); color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }

.nt-grupo { display: grid; gap: 10px; }

/* Tarjeta de Notificación */
.nt-aviso { 
  background: #fff; 
  border: 1px solid var(--nt-linea); 
  border-left-width: 5px; 
  border-radius: 12px; 
  padding: 14px 16px; 
  display: flex; 
  gap: 14px; 
  align-items: center; 
  text-align: left;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  position: relative;
}
.nt-aviso:hover { 
  transform: translateY(-2px); 
  box-shadow: 0 4px 12px rgba(0,0,0,0.08); 
}
.nt-aviso:active { transform: translateY(0); }

.nt-aviso-texto { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
.nt-aviso-titulo { font-weight: 600; font-size: 0.98rem; }
.nt-aviso-detalle { font-size: 0.86rem; color: var(--nt-gris); line-height: 1.45; }
.nt-icono { width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; flex-shrink: 0; }

/* Colores de tarjetas según el tipo */
.nt-t-vencido { border-left-color: var(--nt-rojo); }
.nt-t-vencido .nt-icono { background: #fdecee; color: var(--nt-rojo); }
.nt-t-porVencer { border-left-color: var(--nt-ambar); }
.nt-t-porVencer .nt-icono { background: #fff4d9; color: #a86f00; }
.nt-t-prestado { border-left-color: var(--nt-azul); }
.nt-t-prestado .nt-icono { background: var(--nt-azul-claro); color: var(--nt-azul); }
.nt-t-devuelto { border-left-color: var(--nt-verde); }
.nt-t-devuelto .nt-icono { background: #dcf5ee; color: #0b8a68; }

/* Botón Descartar */
.nt-btn-descartar {
  background: transparent;
  border: none;
  color: #cbd5e1;
  cursor: pointer;
  padding: 6px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}
.nt-btn-descartar:hover { background: #f1f5f9; color: var(--nt-rojo); }

/* Estado vacío */
.nt-vacio { background: #fff; border: 1px dashed #b9c9e4; border-radius: 14px; padding: 40px 20px; display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; color: var(--nt-verde); }
.nt-vacio-titulo { font-size: 1.1rem; font-weight: 700; color: var(--nt-tinta); margin-top: 4px; }
.nt-vacio-texto { color: var(--nt-gris); font-size: 0.9rem; max-width: 34ch; }

/* Animaciones de lista */
.lista-enter-active, .lista-leave-active { transition: all 0.3s ease; }
.lista-enter-from, .lista-leave-to { opacity: 0; transform: translateY(15px); }
.lista-leave-active { position: absolute; }

@media (prefers-reduced-motion: no-preference) {
  .nt-carga .nt-cifra-valor { animation: nt-pulso 1.1s ease-in-out infinite; }
  @keyframes nt-pulso { 50% { opacity: 0.35; } }
}
</style>