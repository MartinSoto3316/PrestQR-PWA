<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import AppIcono from '@/components/AppIcono.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { mostrarToast } = useToast()

/* ---------- Configuración de la vista (no son datos) ---------- */
const MESES_EN_GRAFICA = 6
const RADIO = 52
const CIRCUNFERENCIA = 2 * Math.PI * RADIO
const G = { w: 340, h: 200, izq: 30, der: 8, arriba: 20, abajo: 30 }

const cargando = ref(true)
const error = ref('')
const datos = ref(null)

async function salir() {
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}

/* ---------- API: GET /api/estadisticas (Admin) ---------- */
const primero = (obj, ...claves) => {
  for (const c of claves) {
    if (obj?.[c] !== undefined && obj?.[c] !== null) return obj[c]
  }
  return undefined
}

const normalizar = (d) => ({
  // La API (EstadisticasResponse) agrupa los totales: { equipos: {...}, prestamos: {...} }
  equiposDisponibles: Number(d?.equipos?.disponibles ?? 0),
  equiposPrestados: Number(d?.equipos?.prestados ?? 0),
  prestamosActivos: Number(d?.prestamos?.activos ?? 0),
  prestamosVencidos: Number(d?.prestamos?.vencidos ?? 0),
  prestamosMes: Number(d?.prestamos?.esteMes ?? 0),
  topEquipos: (primero(d, 'topEquipos', 'equiposMasPrestados') ?? []).map((e) => ({
    nombre: primero(e, 'nombre', 'equipo') ?? 'Sin nombre',
    veces: Number(primero(e, 'veces', 'cantidad', 'total') ?? 0)
  })),
  prestamosPorMes: (primero(d, 'prestamosPorMes', 'porMes') ?? []).map((m) => ({
    mes: primero(m, 'mes', 'periodo') ?? '',
    cantidad: Number(primero(m, 'cantidad', 'total', 'prestamos') ?? 0)
  }))
})

const cargarEstadisticas = async () => {
  try {
    cargando.value = true
    error.value = ''
    datos.value = normalizar((await api('/estadisticas')) ?? {})
  } catch (e) {
    error.value = e?.message || 'No se pudo conectar con el servidor.'
    mostrarToast('Error al cargar el dashboard', true)
  } finally {
    cargando.value = false
  }
}

/* ---------- Vista: siempre hay algo que mostrar ---------- */
const VACIO = normalizar({})
const vista = computed(() => datos.value ?? VACIO)

const hoyTexto = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })

const etiquetaMes = (valor) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(valor))
  if (!m) return String(valor)
  return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')
}

const serieMeses = computed(() => {
  const real = vista.value.prestamosPorMes
  if (real.length) return real.map((m) => ({ mes: etiquetaMes(m.mes), cantidad: m.cantidad }))
  const hoy = new Date()
  return Array.from({ length: MESES_EN_GRAFICA }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - (MESES_EN_GRAFICA - 1 - i), 1)
    return { mes: d.toLocaleDateString('es-MX', { month: 'short' }).replace('.', ''), cantidad: 0 }
  })
})

/* ---------- Anillo de inventario ---------- */
const totalEquipos = computed(() => vista.value.equiposDisponibles + vista.value.equiposPrestados)

const segmentos = computed(() => {
  const d = vista.value
  const conRetraso = Math.min(d.prestamosVencidos, d.equiposPrestados)
  const items = [
    { clave: 'disponibles', etiqueta: 'Disponibles', valor: d.equiposDisponibles, color: 'var(--d-verde)' },
    { clave: 'prestados', etiqueta: 'Prestados', valor: d.equiposPrestados - conRetraso, color: 'var(--d-ambar)' },
    { clave: 'retraso', etiqueta: 'Con retraso', valor: conRetraso, color: 'var(--d-rojo)' }
  ]
  const total = items.reduce((s, i) => s + i.valor, 0)
  const varios = items.filter((i) => i.valor > 0).length > 1
  let acumulado = 0
  return items.map((i) => {
    const largo = total ? (i.valor / total) * CIRCUNFERENCIA : 0
    const hueco = varios ? Math.min(3, largo) : 0
    const seg = {
      ...i,
      porcentaje: total ? Math.round((i.valor / total) * 100) : 0,
      dash: `${Math.max(largo - hueco, 0)} ${CIRCUNFERENCIA}`,
      offset: -acumulado
    }
    acumulado += largo
    return seg
  })
})

const utilizacion = computed(() =>
  totalEquipos.value ? Math.round((vista.value.equiposPrestados / totalEquipos.value) * 100) : 0
)

const mensajeInventario = computed(() => {
  if (!totalEquipos.value) return 'Aún no hay equipos registrados en el inventario.'
  const n = vista.value.prestamosVencidos
  if (n > 0) return `${n} ${n === 1 ? 'préstamo pasó' : 'préstamos pasaron'} su fecha límite y necesitan seguimiento.`
  return 'Ningún préstamo está vencido. El inventario va al corriente.'
})

/* ---------- Indicadores ---------- */
const promedioMensual = computed(() => {
  const s = serieMeses.value
  if (!s.length) return 0
  return Math.round((s.reduce((a, m) => a + m.cantidad, 0) / s.length) * 10) / 10
})

const variacion = computed(() => {
  const s = serieMeses.value
  if (s.length < 2) return null
  const diff = s[s.length - 1].cantidad - s[s.length - 2].cantidad
  return {
    texto: diff === 0 ? 'Igual que el mes anterior' : `${diff > 0 ? '+' : ''}${diff} frente al mes anterior`,
    clase: diff > 0 ? 'sube' : diff < 0 ? 'baja' : 'igual'
  }
})

const indicadores = computed(() => {
  const d = vista.value
  return [
    { clave: 'activos', etiqueta: 'Préstamos activos', valor: d.prestamosActivos || d.equiposPrestados },
    { clave: 'vencidos', etiqueta: 'Vencidos', valor: d.prestamosVencidos, alerta: d.prestamosVencidos > 0 },
    { clave: 'mes', etiqueta: 'Este mes', valor: d.prestamosMes, nota: variacion.value },
    { clave: 'promedio', etiqueta: 'Promedio mensual', valor: promedioMensual.value }
  ]
})

/* ---------- Ranking ---------- */
const maxVeces = computed(() => Math.max(...vista.value.topEquipos.map((e) => e.veces), 1))
const anchoEquipo = (veces) => `${Math.max((veces / maxVeces.value) * 100, 4)}%`

/* ---------- Gráfica de barras (SVG) ---------- */
const maxEje = computed(() => {
  const max = Math.max(...serieMeses.value.map((m) => m.cantidad), 0)
  return max <= 4 ? 4 : Math.ceil(max / 4) * 4
})
const areaH = G.h - G.arriba - G.abajo
const areaW = G.w - G.izq - G.der

const ticks = computed(() =>
  [0, 1, 2, 3, 4].map((i) => ({ valor: (maxEje.value / 4) * i, y: G.arriba + areaH - (i / 4) * areaH }))
)

const barras = computed(() => {
  const n = serieMeses.value.length
  const paso = areaW / n
  const ancho = Math.min(paso * 0.58, 38)
  return serieMeses.value.map((m, i) => {
    const alto = m.cantidad ? Math.max((m.cantidad / maxEje.value) * areaH, 3) : 2
    return {
      i, mes: m.mes, valor: m.cantidad, ancho, alto,
      x: G.izq + i * paso + (paso - ancho) / 2,
      y: G.arriba + areaH - alto,
      actual: i === n - 1
    }
  })
})

const hayPrestamos = computed(() => serieMeses.value.some((m) => m.cantidad > 0))
const picoMes = computed(() =>
  hayPrestamos.value ? serieMeses.value.reduce((a, b) => (b.cantidad > a.cantidad ? b : a)) : null
)
const resumenGrafica = computed(() => 'Préstamos por mes: ' + serieMeses.value.map((m) => `${m.mes} ${m.cantidad}`).join(', '))

onMounted(cargarEstadisticas)
</script>

<template>
  <section class="pantalla d-raiz" :class="{ 'd-carga': cargando }" :aria-busy="cargando">
    <header class="barra">
      <h1><AppIcono :nombre="route.meta.icono" /> {{ route.meta.titulo || 'Dashboard' }}</h1>
      <div class="d-acciones">
        <button type="button" class="boton-icono" title="Actualizar" :disabled="cargando" @click="cargarEstadisticas">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" :class="{ 'd-gira': cargando }" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-3-6.7" /><path d="M21 4v5h-5" />
          </svg>
        </button>
        <RouterLink :to="{ name: 'perfil' }" class="boton-icono" title="Mi perfil" aria-label="Mi perfil">
          <AppIcono nombre="usuario" />
        </RouterLink>
        <button type="button" class="boton-icono" title="Cerrar sesión" @click="salir">
          <AppIcono nombre="salir" />
        </button>
      </div>
    </header>
    <p class="d-fecha">{{ hoyTexto }}</p>

    <div v-if="error" class="d-error" role="alert">
      <span>No se pudieron cargar las estadísticas. {{ error }}</span>
      <button type="button" @click="cargarEstadisticas">Reintentar</button>
    </div>

    <!-- Estado del inventario -->
    <div class="d-hero">
      <div class="d-anillo-caja">
        <svg class="d-anillo" viewBox="0 0 140 140" role="img" :aria-label="`Inventario: ${totalEquipos} equipos`">
          <circle cx="70" cy="70" :r="RADIO" class="d-pista" />
          <circle
            v-for="s in segmentos" v-show="s.valor > 0" :key="s.clave"
            cx="70" cy="70" :r="RADIO" fill="none" stroke-width="14"
            :style="{ stroke: s.color }"
            :stroke-dasharray="s.dash" :stroke-dashoffset="s.offset"
            transform="rotate(-90 70 70)"
          />
          <text x="70" y="68" text-anchor="middle" class="d-anillo-num">{{ totalEquipos }}</text>
          <text x="70" y="86" text-anchor="middle" class="d-anillo-sub">equipos</text>
        </svg>
      </div>

      <div class="d-hero-info">
        <h2>Estado del inventario</h2>
        <p class="d-hero-texto">{{ mensajeInventario }}</p>

        <div class="d-leyenda">
          <div v-for="s in segmentos" :key="s.clave" class="d-leyenda-fila">
            <span class="d-punto" :style="{ background: s.color }"></span>
            <span class="d-leyenda-nombre">{{ s.etiqueta }}</span>
            <strong>{{ s.valor }}</strong>
            <span class="d-leyenda-pct">{{ s.porcentaje }}%</span>
          </div>
        </div>

        <div class="d-uso" role="img" :aria-label="`${utilizacion}% del inventario en préstamo`">
          <div class="d-uso-barra"><span :style="{ width: `${utilizacion}%` }"></span></div>
          <span class="d-uso-texto">{{ utilizacion }}% del inventario está en préstamo</span>
        </div>
      </div>
    </div>

    <!-- Indicadores -->
    <div class="d-indicadores">
      <div v-for="i in indicadores" :key="i.clave" class="d-indicador" :class="{ 'd-alerta': i.alerta }">
        <span class="d-ind-valor">{{ i.valor }}</span>
        <span class="d-ind-etiqueta">{{ i.etiqueta }}</span>
        <span v-if="i.nota" class="d-ind-nota" :class="`d-${i.nota.clase}`">{{ i.nota.texto }}</span>
      </div>
    </div>

    <div class="d-paneles">
      <!-- Ranking -->
      <div class="d-panel">
        <h2>Equipos más prestados</h2>
        <p class="d-panel-sub">Los que más salen del almacén</p>

        <div v-if="vista.topEquipos.length" class="d-ranking">
          <div v-for="(eq, i) in vista.topEquipos" :key="i" class="d-rank-fila">
            <span class="d-rank-num" :class="{ 'd-primero': i === 0 }">{{ i + 1 }}</span>
            <div class="d-rank-cuerpo">
              <div class="d-rank-linea">
                <span class="d-rank-nombre">{{ eq.nombre }}</span>
                <strong>{{ eq.veces }}</strong>
              </div>
              <div class="d-rank-pista"><span :style="{ width: anchoEquipo(eq.veces) }"></span></div>
            </div>
          </div>
        </div>

        <div v-else class="d-vacio">
          <div class="d-fantasma" aria-hidden="true">
            <span style="width: 90%"></span><span style="width: 62%"></span><span style="width: 38%"></span>
          </div>
          <p>Cuando se registren préstamos, aquí verás qué equipos tienen más demanda.</p>
        </div>
      </div>

      <!-- Gráfica -->
      <div class="d-panel">
        <h2>Préstamos por mes</h2>
        <p v-if="picoMes" class="d-panel-sub">Mes más activo: {{ picoMes.mes }} con {{ picoMes.cantidad }}</p>
        <p v-else class="d-panel-sub">Sin préstamos en los últimos meses</p>

        <svg class="d-grafica" :viewBox="`0 0 ${G.w} ${G.h}`" role="img" :aria-label="resumenGrafica">
          <g v-for="t in ticks" :key="t.valor">
            <line :x1="G.izq" :x2="G.w - G.der" :y1="t.y" :y2="t.y" class="d-rejilla" />
            <text :x="G.izq - 8" :y="t.y" text-anchor="end" dominant-baseline="central" class="d-eje">{{ t.valor }}</text>
          </g>
          <g v-for="b in barras" :key="b.i">
            <rect :x="b.x" :y="b.y" :width="b.ancho" :height="b.alto" rx="4"
              :class="['d-barra', { 'd-actual': b.actual, 'd-cero': !b.valor }]" />
            <text v-if="b.valor" :x="b.x + b.ancho / 2" :y="b.y - 6" text-anchor="middle" class="d-valor-barra">{{ b.valor }}</text>
            <text :x="b.x + b.ancho / 2" :y="G.h - 9" text-anchor="middle" class="d-eje d-mes">{{ b.mes }}</text>
          </g>
        </svg>
      </div>
    </div>
  </section>
</template>

<style scoped>
.d-raiz {
  --d-azul: #1b4aa6;
  --d-azul-osc: #0f2d6b;
  --d-azul-claro: #e8effb;
  --d-tinta: #0f2342;
  --d-gris: #5b6b82;
  --d-linea: #dbe4f1;
  --d-verde: #14a37f;
  --d-ambar: #f0a400;
  --d-rojo: #d93a4a;
  container-type: inline-size;
  color: var(--d-tinta);
}

.d-acciones { display: flex; gap: 8px; }
.d-fecha { margin: -4px 0 16px; color: var(--d-gris); font-size: 0.9rem; text-transform: capitalize; }
.d-gira { animation: d-girar 0.9s linear infinite; }
@keyframes d-girar { to { transform: rotate(360deg); } }

.d-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fdecee; border-left: 4px solid var(--d-rojo); padding: 12px 16px; border-radius: 10px; margin-bottom: 14px; font-size: 0.9rem; }
.d-error button { background: var(--d-rojo); color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }

/* Hero */
.d-hero { background: var(--d-azul-osc); color: #fff; border-radius: 20px; padding: 22px; display: grid; gap: 22px; margin-bottom: 14px; }
.d-anillo-caja { display: flex; justify-content: center; }
.d-anillo { width: min(220px, 62%); height: auto; }
.d-pista { fill: none; stroke: rgba(255, 255, 255, 0.12); stroke-width: 14; }
.d-anillo-num { font-weight: 700; font-size: 34px; fill: #fff; font-variant-numeric: tabular-nums; }
.d-anillo-sub { font-size: 10px; fill: #a9bde3; }
.d-hero-info h2 { font-size: 1.2rem; margin: 0 0 6px; color: #fff; }
.d-hero-texto { margin: 0 0 14px; color: #c3d2ef; font-size: 0.92rem; line-height: 1.5; }
.d-leyenda { margin-bottom: 14px; }
.d-leyenda-fila { display: grid; grid-template-columns: 10px 1fr auto 44px; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.1); font-size: 0.92rem; }
.d-leyenda-fila:last-child { border-bottom: 0; }
.d-punto { width: 10px; height: 10px; border-radius: 3px; }
.d-leyenda-fila strong { font-size: 1.05rem; font-variant-numeric: tabular-nums; color: #fff; }
.d-leyenda-pct { color: #a9bde3; text-align: right; font-size: 0.85rem; }
.d-uso-barra { height: 6px; background: rgba(255, 255, 255, 0.12); border-radius: 99px; overflow: hidden; }
.d-uso-barra span { display: block; height: 100%; background: var(--d-ambar); border-radius: 99px; transition: width 0.6s ease; }
.d-uso-texto { display: block; margin-top: 8px; font-size: 0.82rem; color: #a9bde3; }

/* Indicadores */
.d-indicadores { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1px; background: var(--d-linea); border: 1px solid var(--d-linea); border-radius: 14px; overflow: hidden; margin-bottom: 14px; }
.d-indicador { background: #fff; padding: 16px; display: flex; flex-direction: column; gap: 2px; text-align: left; }
.d-ind-valor { font-size: 2rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
.d-ind-etiqueta { font-size: 0.85rem; color: var(--d-gris); }
.d-alerta .d-ind-valor { color: var(--d-rojo); }
.d-ind-nota { font-size: 0.78rem; margin-top: 4px; font-weight: 600; }
.d-sube { color: var(--d-verde); }
.d-baja { color: var(--d-rojo); }
.d-igual { color: var(--d-gris); }

/* Paneles */
.d-paneles { display: grid; gap: 14px; }
.d-panel { background: #fff; border: 1px solid var(--d-linea); border-radius: 14px; padding: 20px; }
.d-panel h2 { font-size: 1.05rem; margin: 0; }
.d-panel-sub { margin: 3px 0 16px; color: var(--d-gris); font-size: 0.85rem; }

.d-ranking { display: grid; gap: 14px; }
.d-rank-fila { display: flex; gap: 12px; align-items: center; }
.d-rank-num { width: 26px; height: 26px; border-radius: 50%; background: var(--d-azul-claro); color: var(--d-azul); display: grid; place-items: center; font-weight: 700; font-size: 0.8rem; flex-shrink: 0; }
.d-rank-num.d-primero { background: var(--d-ambar); color: var(--d-tinta); }
.d-rank-cuerpo { flex: 1; min-width: 0; }
.d-rank-linea { display: flex; justify-content: space-between; gap: 10px; font-size: 0.92rem; margin-bottom: 6px; }
.d-rank-nombre { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.d-rank-pista { height: 6px; background: var(--d-azul-claro); border-radius: 99px; overflow: hidden; }
.d-rank-pista span { display: block; height: 100%; background: var(--d-azul); border-radius: 99px; }

.d-vacio p { margin: 14px 0 0; font-size: 0.88rem; color: var(--d-gris); line-height: 1.5; }
.d-fantasma { display: grid; gap: 14px; }
.d-fantasma span { display: block; height: 10px; background: var(--d-azul-claro); border-radius: 99px; }

.d-grafica { width: 100%; height: auto; display: block; }
.d-rejilla { stroke: var(--d-linea); stroke-width: 1; stroke-dasharray: 3 4; }
.d-eje { fill: var(--d-gris); font-size: 10px; }
.d-eje.d-mes { text-transform: capitalize; font-size: 11px; }
.d-barra { fill: var(--d-azul); }
.d-barra.d-actual { fill: var(--d-verde); }
.d-barra.d-cero { fill: var(--d-linea); }
.d-valor-barra { fill: var(--d-tinta); font-size: 11px; font-weight: 700; }

@media (prefers-reduced-motion: no-preference) {
  .d-carga .d-ind-valor, .d-carga .d-anillo-num { animation: d-pulso 1.1s ease-in-out infinite; }
  @keyframes d-pulso { 50% { opacity: 0.35; } }
}

/* Responde al ancho del contenedor, no al de la ventana (hay menú lateral) */
@container (min-width: 620px) {
  .d-hero { grid-template-columns: 220px 1fr; align-items: center; gap: 32px; padding: 28px; }
  .d-indicadores { grid-template-columns: repeat(4, 1fr); }
}
@container (min-width: 860px) {
  .d-paneles { grid-template-columns: 1fr 1.25fr; }
}
</style>