import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const Pendiente = () => import('@/views/PendienteView.vue')

const routes = [
  { path: '/', redirect: () => inicioDe(useAuthStore().rol) },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { publica: true } },

  // ---------- Administrador ----------
  { path: '/dashboard', name: 'dashboard', component: () => import('@/views/admin/DashboardView.vue'), meta: { rol: 'admin', tab: 'dashboard', titulo: 'Dashboard', icono: 'dashboard' } },
  { path: '/escanear', name: 'escanear', component: Pendiente, meta: { rol: 'admin', tab: 'escanear', titulo: 'Escanear equipo', icono: 'qr' } },
  { path: '/equipos', name: 'equipos', component: () => import('@/views/admin/EquiposView.vue'), meta: { rol: 'admin', tab: 'equipos' } },
  { path: '/equipos/nuevo', name: 'equipo-nuevo', component: () => import('@/views/admin/EquipoFormularioView.vue'), meta: { rol: 'admin', tab: 'equipos' } },
  { path: '/equipos/:id/editar', name: 'equipo-editar', component: () => import('@/views/admin/EquipoFormularioView.vue'), props: true, meta: { rol: 'admin', tab: 'equipos' } },
  { path: '/equipos/:id', name: 'equipo-detalle', component: () => import('@/views/admin/EquipoDetalleView.vue'), props: true, meta: { rol: 'admin', tab: 'equipos' } },
  { path: '/prestamos', name: 'prestamos', component: () => import('@/views/admin/PrestamosView.vue'), meta: { rol: 'admin', tab: 'prestamos' } },
  { path: '/prestamos/:id', name: 'prestamo-detalle', component: () => import('@/views/admin/PrestamoDetalleView.vue'), props: true, meta: { rol: 'admin', tab: 'prestamos' } },
  { path: '/alumnos', name: 'alumnos', component: () => import('@/views/admin/AlumnosView.vue'), meta: { rol: 'admin', tab: 'alumnos' } },
  { path: '/alumnos/nuevo', name: 'alumno-nuevo', component: () => import('@/views/admin/AlumnoFormularioView.vue'), meta: { rol: 'admin', tab: 'alumnos' } },
  { path: '/alumnos/:id/editar', name: 'alumno-editar', component: () => import('@/views/admin/AlumnoFormularioView.vue'), props: true, meta: { rol: 'admin', tab: 'alumnos' } },
  { path: '/alumnos/:id', name: 'alumno-detalle', component: () => import('@/views/admin/AlumnoDetalleView.vue'), props: true, meta: { rol: 'admin', tab: 'alumnos' } },

  // ---------- Alumno ----------
   // ---------- Alumno ----------
  { path: '/mis-prestamos', name: 'mis-prestamos', component: () => import('@/views/alumno/MisPrestamosView.vue'), meta: { rol: 'alumno', tab: 'mis-prestamos', titulo: 'Mis préstamos', icono: 'lista' } },
  { path: '/notificaciones', name: 'notificaciones', component: () => import('@/views/alumno/NotificacionesView.vue'), meta: { rol: 'alumno', tab: 'notificaciones', titulo: 'Notificaciones', icono: 'campana' } },
  { path: '/ayuda', name: 'ayuda', component: () => import('@/views/alumno/AyudaView.vue'), meta: { rol: 'alumno', tab: 'ayuda', titulo: 'Ayuda', icono: 'ayuda' } },
  { path: '/perfil', name: 'perfil', component: () => import('@/views/alumno/PerfilView.vue'), meta: { rol: 'alumno', tab: 'perfil' } },
]

export function inicioDe(rol) {
  if (rol === 'admin') return { name: 'dashboard' }
  if (rol === 'alumno') return { name: 'mis-prestamos' }
  return { name: 'login' }
}

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const auth = useAuthStore()

  if (to.meta.publica) {
    return auth.autenticado ? inicioDe(auth.rol) : true
  }
  if (!auth.autenticado) {
    return { name: 'login' }
  }
  if (to.meta.rol && to.meta.rol !== auth.rol) {
    return inicioDe(auth.rol)
  }
  return true
})

export default router