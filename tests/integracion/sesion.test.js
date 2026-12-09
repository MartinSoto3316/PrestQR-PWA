import { describe, expect, it } from 'vitest'
import { abrirApp, boton, error, esperar, esperarRuta, rutaActual, sesionDe, simularApi } from './ayudas'

const SIN_ESTADISTICAS = { equipos: {}, prestamos: {}, topEquipos: [], prestamosPorMes: [] }
const API_ALUMNO = {
  'GET /notificaciones': [],
  'GET /mis-prestamos?estado=activo': [],
  'GET /mis-prestamos?estado=completado': [],
}

async function llenarLogin(w, email, password) {
  await w.get('input[type=email]').setValue(email)
  await w.get('input[type=password]').setValue(password)
  await w.get('form').trigger('submit')
}

describe('inicio de sesión', () => {
  it('el administrador entra al dashboard y ve su menú', async () => {
    const llamadas = simularApi({ 'POST /auth/login': sesionDe('admin'), 'GET /estadisticas': SIN_ESTADISTICAS })
    const w = await abrirApp('/')
    expect(rutaActual()).toBe('login')
    expect(w.find('.navegacion').exists()).toBe(false)

    await llenarLogin(w, 'Admin@UTS.edu.mx', 'secreta123')
    await esperarRuta('dashboard')

    expect(llamadas[0].body).toEqual({ email: 'admin@uts.edu.mx', password: 'secreta123' })
    expect(llamadas[1].headers.Authorization).toBe('Bearer jwt-admin')
    expect(w.findAll('.navegacion a:not(.navegacion-usuario)').map((a) => a.text())).toEqual(['Inicio', 'Escanear', 'Equipos', 'Préstamos', 'Alumnos'])
  })

  it('el alumno entra a sus préstamos y no ve Escanear', async () => {
    simularApi({ 'POST /auth/login': sesionDe('alumno'), ...API_ALUMNO })
    const w = await abrirApp('/login')
    await llenarLogin(w, 'alumno@uts.edu.mx', 'secreta123')
    await esperarRuta('mis-prestamos')
    expect(w.get('.navegacion').text()).not.toContain('Escanear')
  })

  it('el menú muestra con qué usuario se está conectado y lleva a su perfil', async () => {
    simularApi({ 'GET /estadisticas': {} })
    const w = await abrirApp('/dashboard', 'admin')
    const usuario = w.get('.navegacion .navegacion-usuario')
    expect(usuario.text()).toContain('Encargado')
    expect(usuario.findAll('small').map((s) => s.text())).toEqual(['Administrador', 'admin@uts.edu.mx'])
    expect(usuario.attributes('href')).toBe('#/perfil')
  })

  it('con contraseña incorrecta muestra el mensaje de la API y se queda en el login', async () => {
    simularApi({ 'POST /auth/login': error(401, 'Correo o contraseña incorrectos.') })
    const w = await abrirApp('/login')
    await llenarLogin(w, 'admin@uts.edu.mx', 'mala')
    await esperar()
    expect(w.get('.toast.error').text()).toBe('Correo o contraseña incorrectos.')
    expect(rutaActual()).toBe('login')
    expect(boton(w, 'Iniciar sesión').element.disabled).toBe(false)
  })
})

describe('protección de rutas', () => {
  it.each(['/escanear', '/equipos', '/mis-prestamos', '/ruta-que-no-existe'])('sin sesión, %s lleva al login', async (ruta) => {
    simularApi({})
    await abrirApp(ruta)
    expect(rutaActual()).toBe('login')
  })

  it.each(['/escanear', '/dashboard', '/alumnos/1', '/login'])('un alumno que abre %s vuelve a sus préstamos (CA-28)', async (ruta) => {
    simularApi(API_ALUMNO)
    await abrirApp(ruta, 'alumno')
    expect(rutaActual()).toBe('mis-prestamos')
  })

  it('un administrador no entra a las pantallas del alumno', async () => {
    // /perfil ya no sirve para esta prueba: es de ambos roles ("Mi perfil" del admin).
    simularApi({ 'GET /estadisticas': SIN_ESTADISTICAS })
    await abrirApp('/mis-prestamos', 'admin')
    expect(rutaActual()).toBe('dashboard')
  })
})

describe('fin de la sesión', () => {
  it('si el token ya no es válido (401) se borra la sesión y vuelve al login', async () => {
    simularApi({ 'GET /equipos': error(401, 'Sesión vencida') })
    await abrirApp('/equipos', 'admin')
    await esperarRuta('login')
    expect(localStorage.getItem('prestqr.sesion')).toBeNull()
  })

  it('cerrar sesión desde el dashboard', async () => {
    simularApi({ 'GET /estadisticas': SIN_ESTADISTICAS })
    const w = await abrirApp('/dashboard', 'admin')
    await w.get('button[title="Cerrar sesión"]').trigger('click')
    await esperarRuta('login')
    expect(localStorage.getItem('prestqr.sesion')).toBeNull()
  })
})
