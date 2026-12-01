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

const cargando = ref(true)
const error = ref('')
const activos = ref([])
const historial = ref([])

async function salir() {
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}

// GET /mis-prestamos?estado=activo|completado (el alumno sale del token)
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
    toast.error('Error al cargar tus préstamos')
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
const DIA_MS = 86400000
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const nombreEquipo = (p) => p.equipo?.nombre ?? `Equipo #${p.equipoId}`

// Estado calculado de cada préstamo activo
const detalle = (p) => {
  const hoy = aFecha(new Date())
  const limite = aFecha(p.fechaLimite)
  const inicio = aFecha(p.fechaPrestamo)
  const faltan = limite ? Math.round((limite - hoy) / DIA_MS) : null
  const vencido = p.vencido !== undefined ? p.vencido : faltan !== null && faltan < 0

  let texto = 'Sin fecha límite'
  if (faltan !== null) {
    if (faltan < 0) texto = `Vencido hace ${plural(-faltan, 'día', 'días')}`
    else if (faltan === 0) texto = 'Vence hoy'
    else if (faltan === 1) texto = 'Vence mañana'
    else texto = `Faltan ${faltan} días`
  }

  let avance = 0
  if (limite && inicio) {
    const total = limite - inicio
    avance = total > 0 ? Math.min(Math.max((hoy - inicio) / total, 0), 1) : 1
  }
  const urgente = !vencido && faltan !== null && faltan <= 2

  return { vencido, urgente, texto, avance: Math.round(avance * 100) }
}

const activosVista = computed(() => activos.value.map((p) => ({ ...p, _d: detalle(p) })))
const vencidos = computed(() => activosVista.value.filter((p) => p._d.vencido).length)

onMounted(cargarPrestamos)
</script>

<template>
  <section class="pantalla mp-raiz" :class="{ 'mp-carga': cargando }" :aria-busy="cargando">
    <header class="barra">
      <h1><AppIcono :nombre="route.meta.icono" /> {{ route.meta.titulo || 'Mis préstamos' }}</h1>
      <button type="button" class="boton-icono" title="Cerrar sesión" @click="salir">
        <AppIcono nombre="salir" />
      </button>
    </header>

    <div class="mp-resumen">
      <div class="mp-cifra">
        <span class="mp-cifra-valor">{{ activos.length }}</span>
        <span class="mp-cifra-etiqueta">En tu poder</span>
      </div>
      <div class="mp-cifra" :class="{ 'mp-rojo': vencidos > 0 }">
        <span class="mp-cifra-valor">{{ vencidos }}</span>
        <span class="mp-cifra-etiqueta">Vencidos</span>
      </div>
      <div class="mp-cifra">
        <span class="mp-cifra-valor">{{ historial.length }}</span>
        <span class="mp-cifra-etiqueta">Devueltos</span>
      </div>
    </div>

    <div v-if="error" class="mp-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="cargarPrestamos">Reintentar</button>
    </div>

    <!-- Activos -->
    <div class="mp-grupo">
      <span class="mp-grupo-titulo">Activos</span>

      <div v-if="!activosVista.length" class="mp-vacio">
        {{ cargando ? 'Cargando tus préstamos…' : 'No tienes préstamos activos. Cuando te presten un equipo aparecerá aquí.' }}
      </div>

      <div
        v-for="p in activosVista" :key="p.id" class="mp-tarjeta"
        :class="{ 'mp-vencido': p._d.vencido, 'mp-urgente': p._d.urgente }"
      >
        <div class="mp-cabecera">
          <span class="mp-equipo">{{ nombreEquipo(p) }}</span>
          <span v-if="p.equipo?.codigo" class="mp-codigo">{{ p.equipo.codigo }}</span>
        </div>

        <div class="mp-estado">
          <span class="mp-estado-texto">{{ p._d.texto }}</span>
          <span class="mp-limite">Límite {{ formatearFecha(p.fechaLimite) }}</span>
        </div>

        <div class="mp-barra" role="img" :aria-label="`${p._d.avance}% del plazo transcurrido`">
          <span :style="{ width: `${p._d.avance}%` }"></span>
        </div>

        <span class="mp-fecha">Prestado el {{ formatearFecha(p.fechaPrestamo) }}</span>
      </div>
    </div>

    <!-- Historial -->
    <div class="mp-grupo">
      <span class="mp-grupo-titulo">Historial</span>

      <div v-if="!historial.length" class="mp-vacio">
        {{ cargando ? 'Cargando…' : 'Aún no tienes préstamos devueltos.' }}
      </div>

      <div v-for="h in historial" :key="h.id" class="mp-fila">
        <span class="mp-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        </span>
        <div class="mp-fila-texto">
          <span class="mp-fila-titulo">{{ nombreEquipo(h) }}</span>
          <span class="mp-fila-detalle">
            Prestado {{ formatearFecha(h.fechaPrestamo) }}<template v-if="h.fechaDevolucion"> y devuelto {{ formatearFecha(h.fechaDevolucion) }}</template>
          </span>
        </div>
        <span v-if="h.equipo?.codigo" class="mp-codigo">{{ h.equipo.codigo }}</span>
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
  gap: 14px;
  align-content: start;
}

.mp-resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.mp-cifra { background: var(--mp-azul-claro); border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; }
.mp-cifra-valor { font-size: 2rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; color: var(--mp-azul); }
.mp-cifra-etiqueta { font-size: 0.82rem; color: var(--mp-gris); }
.mp-rojo { background: #fdecee; }
.mp-rojo .mp-cifra-valor { color: var(--mp-rojo); }

.mp-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fdecee; border-left: 4px solid var(--mp-rojo); padding: 12px 16px; border-radius: 10px; font-size: 0.9rem; }
.mp-error button { background: var(--mp-rojo); color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }

.mp-grupo { display: grid; gap: 10px; }
.mp-grupo-titulo { font-size: 1.05rem; font-weight: 700; margin-top: 4px; }

.mp-vacio { background: #fff; border: 1px dashed #b9c9e4; border-radius: 12px; padding: 22px 18px; color: var(--mp-gris); font-size: 0.9rem; line-height: 1.5; text-align: left; }

.mp-tarjeta { background: #fff; border: 1px solid var(--mp-linea); border-left: 5px solid var(--mp-azul); border-radius: 14px; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; text-align: left; }
.mp-tarjeta.mp-urgente { border-left-color: var(--mp-ambar); }
.mp-tarjeta.mp-vencido { border-left-color: var(--mp-rojo); background: #fffafa; }
.mp-cabecera { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.mp-equipo { font-size: 1.1rem; font-weight: 700; overflow-wrap: anywhere; }
.mp-codigo { font-size: 0.78rem; font-weight: 600; background: var(--mp-azul-claro); color: var(--mp-azul); padding: 3px 9px; border-radius: 6px; white-space: nowrap; }

.mp-estado { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.mp-estado-texto { font-weight: 700; font-size: 0.95rem; color: var(--mp-azul); }
.mp-urgente .mp-estado-texto { color: #a86f00; }
.mp-vencido .mp-estado-texto { color: var(--mp-rojo); }
.mp-limite { font-size: 0.85rem; color: var(--mp-gris); }

.mp-barra { height: 7px; background: var(--mp-azul-claro); border-radius: 99px; overflow: hidden; }
.mp-barra span { display: block; height: 100%; background: var(--mp-azul); border-radius: 99px; transition: width 0.5s ease; }
.mp-urgente .mp-barra span { background: var(--mp-ambar); }
.mp-vencido .mp-barra { background: #f9d5d9; }
.mp-vencido .mp-barra span { background: var(--mp-rojo); }
.mp-fecha { font-size: 0.8rem; color: var(--mp-gris); }

.mp-fila { background: #fff; border: 1px solid var(--mp-linea); border-radius: 12px; padding: 12px 14px; display: flex; align-items: center; gap: 12px; text-align: left; }
.mp-check { width: 30px; height: 30px; border-radius: 50%; background: #dcf5ee; color: #0b8a68; display: grid; place-items: center; flex-shrink: 0; }
.mp-fila-texto { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.mp-fila-titulo { font-weight: 600; font-size: 0.95rem; overflow-wrap: anywhere; }
.mp-fila-detalle { font-size: 0.82rem; color: var(--mp-gris); }

@media (prefers-reduced-motion: no-preference) {
  .mp-carga .mp-cifra-valor { animation: mp-pulso 1.1s ease-in-out infinite; }
  @keyframes mp-pulso { 50% { opacity: 0.35; } }
}
</style>