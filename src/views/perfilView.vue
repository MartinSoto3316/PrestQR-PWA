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
const toast = useToast()

const CAMPOS = [
  { etiqueta: 'Correo', clave: 'email' },
  { etiqueta: 'Matrícula', clave: 'matricula' },
  { etiqueta: 'Carrera', clave: 'carrera' },
  { etiqueta: 'Rol', clave: 'rol' }
]

const cargando = ref(true)
const error = ref('')
const prestamos = ref(null)

const usuario = computed(() => auth.usuario ?? null)

async function salir() {
  await auth.cerrarSesion()
  router.replace({ name: 'login' })
}

async function cargarResumen() {
  try {
    cargando.value = true
    error.value = ''
    const lista = await api('/mis-prestamos')
    prestamos.value = Array.isArray(lista) ? lista : []
  } catch (e) {
    prestamos.value = null
    error.value = e?.message || 'No se pudo conectar con el servidor.'
    toast.error('No se pudo cargar el resumen de préstamos')
  } finally {
    cargando.value = false
  }
}

const nombre = computed(() => usuario.value?.nombre || usuario.value?.email || 'Tu cuenta')
const iniciales = computed(() => {
  const t = (usuario.value?.nombre || usuario.value?.email || '').trim()
  return t ? t.split(/\s+/).slice(0, 2).map((p) => p[0].toUpperCase()).join('') : '?'
})

const datos = computed(() =>
  CAMPOS.map((c) => ({ ...c, valor: usuario.value?.[c.clave] }))
    .filter((c) => c.valor !== undefined && c.valor !== null && c.valor !== '')
)

const aFecha = (valor) => {
  if (!valor) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor))
  const f = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(valor)
  if (Number.isNaN(f.getTime())) return null
  f.setHours(0, 0, 0, 0)
  return f
}

const resumen = computed(() => {
  const lista = prestamos.value ?? []
  const hoy = aFecha(new Date())
  const activos = lista.filter((p) => String(p.estado ?? '').toLowerCase() === 'activo')
  const vencidos = activos.filter((p) => {
    const l = aFecha(p.fechaLimite)
    return l && l < hoy
  })
  return [
    { clave: 'activos', etiqueta: 'Activos', valor: activos.length },
    { clave: 'vencidos', etiqueta: 'Vencidos', valor: vencidos.length, alerta: vencidos.length > 0 },
    { clave: 'total', etiqueta: 'En total', valor: lista.length }
  ]
})

onMounted(cargarResumen)
</script>

<template>
  <section class="pantalla pf-raiz" :class="{ 'pf-carga': cargando }" :aria-busy="cargando">
    <header class="barra">
      <h1><AppIcono :nombre="route.meta.icono" /> {{ route.meta.titulo || 'Perfil' }}</h1>
      <button type="button" class="boton-icono" title="Cerrar sesión" @click="salir">
        <AppIcono nombre="salir" />
      </button>
    </header>

    <div class="pf-portada">
      <div class="pf-avatar" aria-hidden="true">{{ iniciales }}</div>
      <div class="pf-portada-texto">
        <span class="pf-nombre">{{ nombre }}</span>
        <span v-if="usuario?.matricula" class="pf-sub">Matrícula {{ usuario.matricula }}</span>
        <span
          v-if="usuario && usuario.activo !== undefined"
          class="pf-estado" :class="usuario.activo ? 'pf-ok' : 'pf-off'"
        >{{ usuario.activo ? 'Cuenta activa' : 'Cuenta desactivada' }}</span>
      </div>
    </div>

    <div v-if="error" class="pf-error" role="alert">
      <span>{{ error }}</span>
      <button type="button" @click="cargarResumen">Reintentar</button>
    </div>

    <div class="pf-tarjeta pf-datos">
      <span class="pf-titulo">Datos de la cuenta</span>
      <div v-for="d in datos" :key="d.clave" class="pf-linea">
        <span class="pf-etiqueta">{{ d.etiqueta }}</span>
        <span class="pf-valor">{{ d.valor }}</span>
      </div>
      <p v-if="!datos.length" class="pf-nota">No hay datos de perfil disponibles.</p>
    </div>

    <div class="pf-tarjeta">
      <span class="pf-titulo">Mis préstamos</span>
      <div class="pf-cifras">
        <div v-for="r in resumen" :key="r.clave" class="pf-cifra" :class="{ 'pf-alerta': r.alerta }">
          <span class="pf-cifra-valor">{{ r.valor }}</span>
          <span class="pf-cifra-etiqueta">{{ r.etiqueta }}</span>
        </div>
      </div>
    </div>

    <button type="button" class="pf-salir" @click="salir">
      <AppIcono nombre="salir" /> Cerrar sesión
    </button>
  </section>
</template>

<style scoped>
.pf-raiz {
  --pf-azul: #1b4aa6;
  --pf-azul-osc: #0f2d6b;
  --pf-azul-claro: #e8effb;
  --pf-tinta: #0f2342;
  --pf-gris: #5b6b82;
  --pf-linea: #dbe4f1;
  --pf-verde: #14a37f;
  --pf-rojo: #d93a4a;
  color: var(--pf-tinta);
  display: grid;
  gap: 14px;
  align-content: start;
}
.pf-raiz > .barra { margin-bottom: 2px; }

.pf-portada { background: var(--pf-azul-osc); color: #fff; border-radius: 20px; padding: 22px; display: flex; align-items: center; gap: 18px; }
.pf-avatar { width: 72px; height: 72px; border-radius: 20px; background: #fff; color: var(--pf-azul-osc); display: grid; place-items: center; font-weight: 700; font-size: 1.6rem; flex-shrink: 0; }
.pf-portada-texto { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: 0; }
.pf-nombre { font-size: 1.45rem; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
.pf-sub { color: #c3d2ef; font-size: 0.9rem; }
.pf-estado { font-size: 0.75rem; font-weight: 600; padding: 3px 10px; border-radius: 99px; }
.pf-ok { background: rgba(20, 163, 127, 0.25); color: #7ff0cf; }
.pf-off { background: rgba(217, 58, 74, 0.3); color: #ffb0b8; }

.pf-error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: #fdecee; border-left: 4px solid var(--pf-rojo); padding: 12px 16px; border-radius: 10px; font-size: 0.9rem; }
.pf-error button { background: var(--pf-rojo); color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer; }

.pf-tarjeta { background: #fff; border: 1px solid var(--pf-linea); border-radius: 14px; padding: 20px; }
.pf-datos { border-left: 5px solid var(--pf-azul); }
.pf-titulo { display: block; font-size: 1.05rem; font-weight: 700; margin-bottom: 8px; }
.pf-linea { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 13px 0; border-bottom: 1px solid var(--pf-azul-claro); text-align: left; }
.pf-linea:last-of-type { border-bottom: 0; padding-bottom: 0; }
.pf-etiqueta { color: var(--pf-gris); font-size: 0.9rem; flex-shrink: 0; }
.pf-valor { font-weight: 600; text-align: right; overflow-wrap: anywhere; text-transform: none; }
.pf-nota { margin: 0; color: var(--pf-gris); font-size: 0.9rem; }

.pf-cifras { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
.pf-cifra { background: var(--pf-azul-claro); border-radius: 12px; padding: 14px 12px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; }
.pf-cifra-valor { font-size: 1.9rem; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
.pf-cifra-etiqueta { font-size: 0.82rem; color: var(--pf-gris); }
.pf-alerta { background: #fdecee; }
.pf-alerta .pf-cifra-valor { color: var(--pf-rojo); }

.pf-salir { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 14px; border-radius: 12px; border: 1px solid var(--pf-rojo); background: #fff; color: var(--pf-rojo); font-weight: 600; font-size: 0.95rem; cursor: pointer; }
.pf-salir:hover { background: #fdecee; }

@media (prefers-reduced-motion: no-preference) {
  .pf-carga .pf-cifra-valor { animation: pf-pulso 1.1s ease-in-out infinite; }
  @keyframes pf-pulso { 50% { opacity: 0.35; } }
}

</style>