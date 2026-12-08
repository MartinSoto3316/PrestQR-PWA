import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrirApp, boton, error, esperar, esperarRuta, simularApi } from './ayudas'

const prestamo = (id, nombre, fechaLimite, extra = {}) => ({
  id, equipoId: id, equipoNombre: nombre, equipoCodigoQr: `EQ-00${id}`, estado: 'activo',
  fechaPrestamo: '2026-11-25T18:00:00Z', fechaLimite, vencido: false, observaciones: null, ...extra,
})
const titulos = (w) => w.findAll('.mp-tarjeta .mp-equipo').map((t) => t.text())

// Mediodía en Hermosillo del 2 de diciembre de 2026.
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-02T19:00:00Z') }))
afterEach(() => vi.useRealTimers())

describe('mis préstamos', () => {
  const API = {
    'GET /notificaciones': [],
    'GET /mis-prestamos?estado=activo': [
      prestamo(1, 'Laptop', '2026-12-10'),
      prestamo(2, 'Cámara', '2026-12-03'),
      prestamo(3, 'Arduino', '2026-11-30', { vencido: true }),
    ],
    'GET /mis-prestamos?estado=completado': [
      prestamo(4, 'Proyector', '2026-11-20', { estado: 'completado', fechaDevolucion: '2026-11-19T18:00:00Z' }),
    ],
  }

  it('resume y describe el plazo de cada préstamo', async () => {
    simularApi(API)
    const w = await abrirApp('/mis-prestamos', 'alumno')
    expect(w.findAll('.mp-cifra-valor').map((v) => v.text())).toEqual(['3', '1', '1'])
    expect(w.findAll('.mp-estado-texto').map((t) => t.text())).toEqual(['Faltan 8 días', 'Vence mañana', 'Vencido hace 2 días'])
    expect(w.text()).toContain('Devuelto el 19/11/2026')
  })

  it('filtra por vencer, vencidos y por texto', async () => {
    simularApi(API)
    const w = await abrirApp('/mis-prestamos', 'alumno')
    await boton(w, 'Por vencer').trigger('click')
    expect(titulos(w)).toEqual(['Cámara'])
    await boton(w, 'Vencidos').trigger('click')
    expect(titulos(w)).toEqual(['Arduino'])
    await boton(w, 'Todos').trigger('click')
    await w.get('.mp-buscador input').setValue('eq-001')
    expect(titulos(w)).toEqual(['Laptop'])
  })

  it('el historial dice si se devolvió a tiempo y al abrirlo muestra las fechas', async () => {
    simularApi({
      ...API,
      'GET /mis-prestamos?estado=completado': [
        prestamo(4, 'Proyector', '2026-11-20', { estado: 'completado', fechaDevolucion: '2026-11-19T18:00:00Z' }),
        // 06:00 UTC del 23 son las 23:00 del 22 en Hermosillo: 2 días después del límite.
        prestamo(5, 'Tripié', '2026-11-20', { estado: 'completado', fechaDevolucion: '2026-11-23T06:00:00Z', observaciones: 'Sin funda' }),
      ],
    })
    const w = await abrirApp('/mis-prestamos', 'alumno')
    expect(w.findAll('.mp-fila .mp-fila-detalle').map((d) => d.text())).toEqual([
      'Devuelto el 19/11/2026 · A tiempo',
      'Devuelto el 22/11/2026 · Con 2 días de retraso',
    ])

    const tripie = w.findAll('.mp-fila-cabecera')[1]
    expect(tripie.attributes('aria-expanded')).toBe('false')
    await tripie.trigger('click')
    expect(tripie.attributes('aria-expanded')).toBe('true')
    const detalles = w.get('#mp-historial-5').text()
    expect(detalles).toContain('Prestado el:25/11/2026')
    expect(detalles).toContain('Fecha límite:20/11/2026')
    expect(detalles).toContain('Devuelto el:22/11/2026')
    expect(detalles).toContain('Observaciones:Sin funda')
  })
})

describe('equipos (catálogo)', () => {
  const API = {
    'GET /notificaciones': [],
    'GET /catalogo': [
      { id: 1, nombre: 'Laptop Dell', modelo: 'Latitude 5420', estado: 'disponible', fotoActualizadaEn: null },
      { id: 2, nombre: 'Cámara Canon', modelo: null, estado: 'prestado', fotoActualizadaEn: null },
    ],
  }
  const nombres = (w) => w.findAll('.lista .fila strong').map((s) => s.text())

  it('cuenta y filtra disponibles y prestados', async () => {
    simularApi(API)
    const w = await abrirApp('/catalogo', 'alumno')
    expect(nombres(w)).toEqual(['Laptop Dell', 'Cámara Canon'])
    await boton(w, 'Prestados (1)').trigger('click')
    expect(nombres(w)).toEqual(['Cámara Canon'])
    await boton(w, 'Disponibles (1)').trigger('click')
    expect(nombres(w)).toEqual(['Laptop Dell'])
  })

  it('al tocar un equipo abre su ficha', async () => {
    simularApi(API)
    const w = await abrirApp('/catalogo', 'alumno')
    await w.findAll('.lista .fila')[1].trigger('click')
    await esperar()
    const ficha = w.get('.ficha')
    expect(ficha.text()).toContain('Cámara Canon')
    expect(ficha.text()).toContain('Sin modelo registrado')
    expect(ficha.text()).toContain('prestado en este momento')
  })
})

it('las notificaciones nuevas aparecen en el globo y se marcan como leídas al abrirlas', async () => {
  const llamadas = simularApi({
    'GET /notificaciones': [
      { id: 1, tipo: 'prestamo', titulo: 'Préstamo registrado', cuerpo: 'Laptop #001', leida: false, creadaEn: '2026-12-02T18:55:00Z' },
      { id: 2, tipo: 'devolucion', titulo: 'Devolución registrada', cuerpo: 'Cámara', leida: true, creadaEn: '2026-12-02T16:00:00Z' },
    ],
    'PATCH /notificaciones/leidas': null,
    'GET /mis-prestamos?estado=activo': [],
    'GET /mis-prestamos?estado=completado': [],
  })
  const w = await abrirApp('/mis-prestamos', 'alumno')
  const globo = () => w.find('.navegacion .globo:not(.globo-ayuda)')
  expect(globo().text()).toBe('1')
  expect(llamadas.some((l) => l.clave.startsWith('PATCH'))).toBe(false)

  await w.findAll('.navegacion a').find((a) => a.text().includes('Notificaciones')).trigger('click')
  await esperarRuta('notificaciones')
  expect(llamadas.at(-1).clave).toBe('PATCH /notificaciones/leidas')
  expect(w.findAll('.notificacion.nueva')).toHaveLength(1)
  expect(w.text()).toContain('Hace 5 min')
  expect(w.text()).toContain('Hace 3 h')

  await w.findAll('.navegacion a')[0].trigger('click')
  await esperarRuta('mis-prestamos')
  expect(globo().exists()).toBe(false)
})

describe('perfil', () => {
  it('actualiza los datos con /auth/me y cierra sesión al confirmar', async () => {
    simularApi({
      'GET /notificaciones': [],
      'GET /auth/me': { id: 1, nombre: 'María López García', email: 'nueva@uts.edu.mx', rol: 'alumno' },
    })
    const w = await abrirApp('/perfil', 'alumno')
    expect(w.text()).toContain('nueva@uts.edu.mx')

    window.confirm = vi.fn().mockReturnValue(true)
    await boton(w, 'Cerrar sesión').trigger('click')
    await esperarRuta('login')
    expect(localStorage.getItem('prestqr.sesion')).toBeNull()
  })

  it('si la API falla conserva los datos guardados en la sesión', async () => {
    simularApi({ 'GET /notificaciones': [], 'GET /auth/me': error(500, 'Error interno') })
    const w = await abrirApp('/perfil', 'alumno')
    expect(w.get('.perfil').text()).toContain('María López')
    expect(w.get('.toast.error').text()).toBe('Error interno')
  })
})
