<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { diasEntre, formatearFecha, formatearFechaHora } from '@/utils/fechas'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import AppIcono from '@/components/AppIcono.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { mostrarToast } = useToast()

const cargando = ref(true)
const error = ref('')
const activos = ref([])
const historial = ref([])

// --- ESTADO INTERACTIVO ---
const busqueda = ref('')
const filtroActivo = ref('todos') // 'todos', 'urgentes', 'vencidos'
const expandidos = ref([]) // IDs de las tarjetas abiertas

async function salir() {
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}

async function cargarPrestamos() {
  try {
    cargando.value = true
    error.value = ''
    const [a, c] = await Promise.all([
      api('/mis-prestamos?estado=activo'),
      api('/mis-prestamos?estado=completado')
    ])
    activos.value = Array.isArray(a) ? a : []
    historial.value = Array.isArray(c) ? c : []
  } catch (e) {
    error.value = e?.message || 'No se pudo conectar con el servidor.'
    mostrarToast('Error al cargar tus préstamos', true)
  } finally {
    cargando.value = false
  }
}

// --- UTILIDADES DE FECHAS ---
const aFecha = (valor) => {
  if (!valor) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor))
  const f = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valor)
  if (Number.isNaN(f.getTime())) return null
  f.setHours(0, 0, 0, 0)
  return f
}
const DIA_MS = 86400000
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const nombreEquipo = (p) => p.equipoNombre || `Equipo #${p.equipoId}`

const detalle = (p) => {
  const hoy = aFecha(new Date())
  const limite = aFecha(p.fechaLimite)
  const inicio = aFecha(p.fechaPrestamo)
  const faltan = limite ? Math.round((limite - hoy) / DIA_MS) : null
  const vencido = p.vencido !== undefined ? p.vencido : faltan !== null && faltan < 0
  const urgente = !vencido && faltan !== null && faltan <= 2

  let texto = 'Sin fecha límite'
  let colorBarra = 'normal' // 'normal', 'urgente', 'vencido'

  if (faltan !== null) {
    if (faltan < 0) {
      texto = `Vencido hace ${plural(-faltan, 'día', 'días')}`
      colorBarra = 'vencido'
    } else if (faltan === 0) {
      texto = 'Vence hoy'
      colorBarra = 'urgente'
    } else if (faltan === 1) {
      texto = 'Vence mañana'
      colorBarra = 'urgente'
    } else {
      texto = `Faltan ${faltan} días`
      colorBarra = faltan <= 2 ? 'urgente' : 'normal'
    }
  }

  let avance = 0
  if (limite && inicio) {
    const total = limite - inicio
    avance = total > 0 ? Math.min(Math.max((hoy - inicio) / total, 0), 1) : 1
  }

  return { vencido, urgente, texto, avance: Math.round(avance * 100), colorBarra }
}

// Préstamo devuelto: ¿a tiempo o con cuántos días de retraso? Se compara el día de la devolución
// en Hermosillo con la fecha límite (igual que el detalle del préstamo del administrador).
const devolucion = (p) => {
  if (!p.fechaDevolucion || !p.fechaLimite) return { texto: 'Devuelto', tarde: false }
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Hermosillo' }).format(new Date(p.fechaDevolucion))
  const retraso = diasEntre(p.fechaLimite, dia)
  return retraso > 0
    ? { texto: `Con ${plural(retraso, 'día', 'días')} de retraso`, tarde: true }
    : { texto: 'A tiempo', tarde: false }
}

// --- VISTAS COMPUTADAS ---
const activosVista = computed(() => activos.value.map((p) => ({ ...p, _d: detalle(p) })))

const activosFiltrados = computed(() => {
  let lista = activosVista.value
  // Filtro por chips
  if (filtroActivo.value === 'urgentes') lista = lista.filter(p => p._d.urgente)
  if (filtroActivo.value === 'vencidos') lista = lista.filter(p => p._d.vencido)

  // Filtro por búsqueda
  if (busqueda.value.trim()) {
    const t = busqueda.value.toLowerCase()
    lista = lista.filter(p => 
      nombreEquipo(p).toLowerCase().includes(t) || 
      (p.equipoCodigoQr && p.equipoCodigoQr.toLowerCase().includes(t))
    )
  }
  return lista
})

const historialFiltrado = computed(() => {
  let lista = historial.value.map((h) => ({ ...h, _dev: devolucion(h) }))
  if (busqueda.value.trim()) {
    const t = busqueda.value.toLowerCase()
    lista = lista.filter(h => 
      nombreEquipo(h).toLowerCase().includes(t) || 
      (h.equipoCodigoQr && h.equipoCodigoQr.toLowerCase().includes(t))
    )
  }
  return lista
})

const vencidosCount = computed(() => activosVista.value.filter((p) => p._d.vencido).length)

// --- ACCIONES INTERACTIVAS ---
const toggleExpandir = (id) => {
  const index = expandidos.value.indexOf(id)
  if (index === -1) expandidos.value.push(id)
  else expandidos.value.splice(index, 1)
}

const estaExpandido = (id) => expandidos.value.includes(id)

onMounted(cargarPrestamos)
</script>

<template>
  <section class="pantalla pantalla-angosta mp-raiz" :class="{ 'mp-carga': cargando }" :aria-busy="cargando">
    <header class="barra">
      <h1><AppIcono :nombre="route.meta.icono" /> {{ route.meta.titulo || 'Mis préstamos' }}</h1>
      <button type="button" class="boton-icono" title="Cerrar sesión" @click="salir">
        <AppIcono nombre="salir" />
      </button>
    </header>

    <!-- Tarjetas Resumen -->
    <div class="mp-resumen">
      <div class="mp-cifra">
        <span class="mp-cifra-valor">{{ activos.length }}</span>
        <span class="mp-cifra-etiqueta">En tu poder</span>
      </div>
      <div class="mp-cifra" :class="{ 'mp-rojo': vencidosCount > 0 }">
        <span class="mp-cifra-valor">{{ vencidosCount }}</span>
        <span class="mp-cifra-etiqueta">Vencidos</span>
      </div>
      <div class="mp-cifra">
        <span class="mp-cifra-valor">{{ historial.length }}</span>
        <span class="mp-cifra-etiqueta">Devueltos</span>
      </div>
    </div>

    <!-- Buscador -->
    <div class="mp-buscador">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input v-model="busqueda" type="text" placeholder="Buscar por equipo o código..." />
    </div>

    <!-- Filtros (Chips) -->
    <div class="mp-chips">
      <button :class="{ active: filtroActivo === 'todos' }" @click="filtroActivo = 'todos'">Todos</button>
      <button :class="{ active: filtroActivo === 'urgentes' }" @click="filtroActivo = 'urgentes'">Por vencer</button>
      <button :class="{ active: filtroActivo === 'vencidos' }" @click="filtroActivo = 'vencidos'">Vencidos</button>
    </div>

    <div v-if="error" class="mp-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="cargarPrestamos">Reintentar</button>
    </div>

    <!-- Activos -->
    <div class="mp-grupo">
      <span class="mp-grupo-titulo">Préstamos Activos</span>

      <div v-if="!activosFiltrados.length && !cargando" class="mp-vacio">
        No tienes préstamos activos que coincidan con tu búsqueda.
      </div>

      <TransitionGroup name="lista" tag="div" class="mp-lista">
        <div
          v-for="p in activosFiltrados" :key="p.id" 
          class="mp-tarjeta"
          :class="[`mp-${p._d.colorBarra}`, { 'mp-abierta': estaExpandido(p.id) }]"
          @click="toggleExpandir(p.id)"
        >
          <div class="mp-cabecera">
            <div class="mp-titulo-grupo">
              <span class="mp-equipo">{{ nombreEquipo(p) }}</span>
              <span v-if="p.equipoCodigoQr" class="mp-codigo">{{ p.equipoCodigoQr }}</span>
            </div>
            <svg class="mp-flecha" :class="{ 'rotada': estaExpandido(p.id) }" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </div>

          <div class="mp-estado">
            <span class="mp-estado-texto">{{ p._d.texto }}</span>
            <span class="mp-limite">Límite: {{ formatearFecha(p.fechaLimite) }}</span>
          </div>

          <div class="mp-barra" role="img" :aria-label="`${p._d.avance}% del plazo transcurrido`">
            <span :style="{ width: `${p._d.avance}%` }"></span>
          </div>

          <!-- Contenido Expandible -->
          <Transition name="desplegar">
            <div v-if="estaExpandido(p.id)" class="mp-detalles" @click.stop>
              <div class="mp-detalle-fila">
                <span class="mp-etiqueta">Prestado el:</span>
                <span class="mp-valor">{{ formatearFechaHora(p.fechaPrestamo) }}</span>
              </div>
              <div class="mp-detalle-fila">
                <span class="mp-etiqueta">Fecha límite:</span>
                <span class="mp-valor">{{ formatearFecha(p.fechaLimite) }}</span>
              </div>
              <div v-if="p.observaciones" class="mp-detalle-fila">
                <span class="mp-etiqueta">Observaciones:</span>
                <span class="mp-valor">{{ p.observaciones }}</span>
              </div>
              <div class="mp-alerta" :class="`mp-alerta-${p._d.colorBarra}`">
                {{ p._d.vencido ? '⚠️ Este equipo está vencido. Por favor, devuélvelo lo antes posible.' : 'ℹ️ Recuerda devolver el equipo en buen estado antes de la fecha límite.' }}
              </div>
            </div>
          </Transition>
        </div>
      </TransitionGroup>
    </div>

    <!-- Historial -->
    <div class="mp-grupo">
      <span class="mp-grupo-titulo">Historial</span>

      <div v-if="!historialFiltrado.length && !cargando" class="mp-vacio">
        {{ busqueda ? 'No se encontraron préstamos en el historial.' : 'Aún no tienes préstamos devueltos.' }}
      </div>

      <div v-for="h in historialFiltrado" :key="h.id" class="mp-fila" :class="{ 'mp-abierta': estaExpandido(h.id) }">
        <button
          type="button"
          class="mp-fila-cabecera"
          :aria-expanded="String(estaExpandido(h.id))"
          :aria-controls="`mp-historial-${h.id}`"
          @click="toggleExpandir(h.id)"
        >
          <span class="mp-check" :class="{ 'mp-check-tarde': h._dev.tarde }" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          </span>
          <span class="mp-fila-texto">
            <span class="mp-fila-titulo-grupo">
              <span class="mp-fila-titulo">{{ nombreEquipo(h) }}</span>
              <span v-if="h.equipoCodigoQr" class="mp-codigo">{{ h.equipoCodigoQr }}</span>
            </span>
            <span class="mp-fila-detalle">
              Devuelto el {{ formatearFecha(h.fechaDevolucion) }} ·
              <span class="mp-situacion" :class="{ 'mp-situacion-tarde': h._dev.tarde }">{{ h._dev.texto }}</span>
            </span>
          </span>
          <svg class="mp-flecha" :class="{ 'rotada': estaExpandido(h.id) }" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
        </button>

        <Transition name="desplegar">
          <div v-if="estaExpandido(h.id)" :id="`mp-historial-${h.id}`" class="mp-detalles mp-detalles-fila">
            <div class="mp-detalle-fila">
              <span class="mp-etiqueta">Prestado el:</span>
              <span class="mp-valor">{{ formatearFechaHora(h.fechaPrestamo) }}</span>
            </div>
            <div class="mp-detalle-fila">
              <span class="mp-etiqueta">Fecha límite:</span>
              <span class="mp-valor">{{ formatearFecha(h.fechaLimite) }}</span>
            </div>
            <div class="mp-detalle-fila">
              <span class="mp-etiqueta">Devuelto el:</span>
              <span class="mp-valor">{{ formatearFechaHora(h.fechaDevolucion) }}</span>
            </div>
            <div class="mp-detalle-fila">
              <span class="mp-etiqueta">Entrega:</span>
              <span class="mp-valor mp-situacion" :class="{ 'mp-situacion-tarde': h._dev.tarde }">{{ h._dev.texto }}</span>
            </div>
            <div v-if="h.observaciones" class="mp-detalle-fila">
              <span class="mp-etiqueta">Observaciones:</span>
              <span class="mp-valor">{{ h.observaciones }}</span>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style scoped>
.mp-raiz {
  --mp-azul: #1b4aa6;
  --mp-azul-claro: #e8effb;
  --mp-tinta: #0f2342;
  --mp-gris: #5b6b82;
  --mp-linea: #dbe4f1;
  --mp-verde: #14a37f;
  --mp-ambar: #f0a400;
  --mp-rojo: #d93a4a;
  color: var(--mp-tinta);
  display: grid;
  gap: 16px;
  align-content: start;
}

/* Resumen */
.mp-resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.mp-cifra { background: var(--mp-azul-claro); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; }
.mp-cifra-valor { font-size: 2rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--mp-azul); }
.mp-cifra-etiqueta { font-size: 0.82rem; color: var(--mp-gris); }
.mp-rojo { background: #fdecee; }
.mp-rojo .mp-cifra-valor { color: var(--mp-rojo); }

/* Buscador y Chips */
.mp-buscador { display: flex; align-items: center; background: #fff; border: 1px solid var(--mp-linea); border-radius: 12px; padding: 0 14px; gap: 10px; color: var(--mp-gris); }
.mp-buscador input { border: none; outline: none; background: transparent; padding: 12px 0; width: 100%; font-size: 0.95rem; color: var(--mp-tinta); }
.mp-chips { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
.mp-chips button { background: #fff; border: 1px solid var(--mp-linea); padding: 6px 14px; border-radius: 99px; font-size: 0.85rem; font-weight: 600; color: var(--mp-gris); cursor: pointer; transition: all 0.2s; white-space: nowrap; }
.mp-chips button.active { background: var(--mp-azul); color: #fff; border-color: var(--mp-azul); }

.mp-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fdecee; border-left: 4px solid var(--mp-rojo); padding: 12px 16px; border-radius: 10px; font-size: 0.9rem; }
.mp-error button { background: var(--mp-rojo); color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }

.mp-grupo { display: grid; gap: 12px; }
.mp-grupo-titulo { font-size: 1.1rem; font-weight: 700; margin-top: 4px; }
.mp-lista { display: grid; gap: 12px; position: relative; }

.mp-vacio { background: #fff; border: 1px dashed #b9c9e4; border-radius: 12px; padding: 22px 18px; color: var(--mp-gris); font-size: 0.9rem; text-align: center; }

/* Tarjetas Activas */
.mp-tarjeta { background: #fff; border: 1px solid var(--mp-linea); border-left: 5px solid var(--mp-azul); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; text-align: left; cursor: pointer; transition: box-shadow 0.2s, transform 0.2s; }
.mp-tarjeta:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.06); transform: translateY(-1px); }
.mp-tarjeta.mp-urgente { border-left-color: var(--mp-ambar); }
.mp-tarjeta.mp-vencido { border-left-color: var(--mp-rojo); background: #fffafa; }
.mp-tarjeta.mp-abierta { box-shadow: 0 4px 16px rgba(0,0,0,0.08); }

.mp-cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.mp-titulo-grupo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.mp-equipo { font-size: 1.1rem; font-weight: 700; overflow-wrap: anywhere; }
.mp-codigo { font-size: 0.78rem; font-weight: 600; background: var(--mp-azul-claro); color: var(--mp-azul); padding: 3px 9px; border-radius: 6px; white-space: nowrap; }

.mp-flecha { color: var(--mp-gris); transition: transform 0.3s ease; flex-shrink: 0; margin-top: 2px; }
.mp-flecha.rotada { transform: rotate(180deg); }

.mp-estado { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.mp-estado-texto { font-weight: 700; font-size: 0.95rem; color: var(--mp-azul); }
.mp-urgente .mp-estado-texto { color: #a86f00; }
.mp-vencido .mp-estado-texto { color: var(--mp-rojo); }
.mp-limite { font-size: 0.85rem; color: var(--mp-gris); }

.mp-barra { height: 8px; background: var(--mp-azul-claro); border-radius: 99px; overflow: hidden; }
.mp-barra span { display: block; height: 100%; background: var(--mp-azul); border-radius: 99px; transition: width 0.5s ease; }
.mp-urgente .mp-barra span { background: var(--mp-ambar); }
.mp-vencido .mp-barra { background: #f9d5d9; }
.mp-vencido .mp-barra span { background: var(--mp-rojo); }

/* Detalles Expandibles */
.mp-detalles { margin-top: 8px; padding-top: 16px; border-top: 1px dashed var(--mp-linea); display: flex; flex-direction: column; gap: 10px; }
.mp-detalle-fila { display: flex; justify-content: space-between; font-size: 0.9rem; }
.mp-etiqueta { color: var(--mp-gris); }
.mp-valor { font-weight: 600; text-align: right; }
.mp-alerta { margin-top: 4px; padding: 10px 12px; border-radius: 8px; font-size: 0.85rem; line-height: 1.4; font-weight: 500; }
.mp-alerta-normal { background: var(--mp-azul-claro); color: var(--mp-azul); }
.mp-alerta-urgente { background: #fff4d9; color: #a86f00; }
.mp-alerta-vencido { background: #fdecee; color: var(--mp-rojo); }

/* Historial */
.mp-fila { background: #fff; border: 1px solid var(--mp-linea); border-radius: 12px; overflow: hidden; transition: box-shadow 0.2s; }
.mp-fila.mp-abierta { box-shadow: 0 4px 16px rgba(0,0,0,0.08); }
.mp-fila-cabecera { width: 100%; padding: 14px 16px; display: flex; align-items: center; gap: 14px; text-align: left; background: none; border: 0; font: inherit; color: inherit; cursor: pointer; transition: background 0.2s; }
.mp-fila-cabecera:hover { background: #f8fafc; }
.mp-fila-cabecera:focus-visible { outline: 3px solid var(--mp-azul); outline-offset: -3px; border-radius: 12px; }
.mp-detalles-fila { margin: 0 16px 14px 62px; padding-top: 12px; }
.mp-check.mp-check-tarde { background: #fff4d9; color: #a86f00; }
.mp-situacion { font-weight: 600; color: #0b8a68; }
.mp-situacion-tarde { color: #a86f00; }
@media (max-width: 480px) { .mp-detalles-fila { margin-left: 16px; } }
.mp-check { width: 32px; height: 32px; border-radius: 50%; background: #dcf5ee; color: #0b8a68; display: grid; place-items: center; flex-shrink: 0; }
.mp-fila-texto { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
.mp-fila-titulo-grupo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.mp-fila-titulo { font-weight: 600; font-size: 0.95rem; overflow-wrap: anywhere; }
.mp-fila-detalle { font-size: 0.82rem; color: var(--mp-gris); }

/* Animaciones de listas y acordeón */
.lista-enter-active, .lista-leave-active { transition: all 0.3s ease; }
.lista-enter-from, .lista-leave-to { opacity: 0; transform: translateY(15px); }
.lista-leave-active { position: absolute; width: 100%; }

.desplegar-enter-active, .desplegar-leave-active { transition: all 0.3s ease; max-height: 300px; opacity: 1; overflow: hidden; }
.desplegar-enter-from, .desplegar-leave-to { max-height: 0; opacity: 0; margin-top: 0; padding-top: 0; }

@media (prefers-reduced-motion: no-preference) {
  .mp-carga .mp-cifra-valor { animation: mp-pulso 1.1s ease-in-out infinite; }
  @keyframes mp-pulso { 50% { opacity: 0.35; } }
}
</style>