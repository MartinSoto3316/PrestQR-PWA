import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

// meta.rol: quién puede entrar ('admin' o 'alumno'). meta.tab: pestaña marcada en la barra inferior.
const routes = [
  { path: '/', redirect: () => inicioDe(useAuthStore().rol) },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { publica: true } },

  // ---------- Administrador ----------
  { path: '/dashboard', name: 'dashboard', component: () => import('@/views/admin/DashboardView.vue'), meta: { rol: 'admin', tab: 'dashboard', titulo: 'Dashboard', icono: 'dashboard' } },
  { path: '/escanear', name: 'escanear', component: () => import('@/views/admin/EscanearView.vue'), meta: { rol: 'admin', tab: 'escanear' } },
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
  { path: '/mis-prestamos', name: 'mis-prestamos', component: () => import('@/views/alumno/MisPrestamosView.vue'), meta: { rol: 'alumno', tab: 'mis-prestamos', titulo: 'Mis préstamos', icono: 'lista' } },
  { path: '/catalogo', name: 'catalogo', component: () => import('@/views/alumno/EquiposAlumnoView.vue'), meta: { rol: 'alumno', tab: 'catalogo', titulo: 'Equipos', icono: 'equipo' } },
  { path: '/notificaciones', name: 'notificaciones', component: () => import('@/views/alumno/NotificacionesView.vue'), meta: { rol: 'alumno', tab: 'notificaciones', titulo: 'Notificaciones', icono: 'campana' } },
  { path: '/ayuda', name: 'ayuda', component: () => import('@/views/alumno/AyudaView.vue'), meta: { rol: 'alumno', tab: 'ayuda', titulo: 'Ayuda', icono: 'ayuda' } },

  // ---------- Ambos roles ----------
  // Sin meta.rol: entra cualquier usuario con sesión. El alumno lo abre desde la barra; el admin, desde el Dashboard.
  { path: '/perfil', name: 'perfil', component: () => import('@/views/PerfilView.vue'), meta: { tab: 'perfil' } },

  // Cualquier otra ruta lleva al inicio según el rol (evita pantallas en blanco).
  { path: '/:ruta(.*)*', redirect: '/' },
]

export function inicioDe(rol) {
  if (rol === 'admin') return { name: 'dashboard' }
  if (rol === 'alumno') return { name: 'mis-prestamos' }
  return { name: 'login' }
}

// Hash (/#/equipos) para que funcione en cualquier hosting estático sin configurar redirecciones.
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

// Protección por rol. Es solo para la interfaz: la API vuelve a validar el rol en cada petición.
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