import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-qrcode-reader', () => ({
  QrcodeStream: { name: 'QrcodeStream', emits: ['detect', 'camera-on', 'error'], template: '<div><slot /></div>' },
}))

import { abrirApp, boton, error, esperar, simularApi } from './ayudas'
import { hoyHermosillo, sumarDias } from '@/utils/fechas'

const equipo = { id: 7, codigoQr: 'LAP-001', nombre: 'Laptop #001', modelo: 'Dell', estado: 'disponible' }
const disponible = { equipo, prestamoActivo: null, accionPermitida: 'prestar' }
const prestado = {
  equipo: { ...equipo, estado: 'prestado' },
  accionPermitida: 'devolver',
  prestamoActivo: {
    id: 31, alumnoNombre: 'María López', alumnoMatricula: '1223100123', vencido: true,
    fechaPrestamo: '2026-11-01T18:00:00Z', fechaLimite: '2026-11-08', observaciones: 'Con cargador',
  },
}
const alumnos = [
  { id: 3, nombre: 'María López', matricula: '1223100123', activo: true },
  { id: 4, nombre: 'Mario Ruiz', matricula: '1223100124', activo: false },
]

async function escanear(w, codigo = 'LAP-001') {
  w.getComponent({ name: 'QrcodeStream' }).vm.$emit('detect', [{ rawValue: codigo }])
  await esperar()
}

async function elegirAlumno(w) {
  await w.get('#buscar-alumno').setValue('mar')
  await vi.advanceTimersByTimeAsync(300)
  await esperar()
  await w.findAll('.resultados-alumnos button')[0].trigger('click')
}

function cambiarConexion(enLinea) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(enLinea)
  window.dispatchEvent(new Event(enLinea ? 'online' : 'offline'))
}

// Solo se controla setTimeout (la espera de la búsqueda de alumnos); lo demás corre normal.
beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => vi.useRealTimers())

describe('préstamo', () => {
  it('escanear → elegir alumno → registrar → listo para el siguiente equipo', async () => {
    const llamadas = simularApi({
      'GET /equipos/qr/LAP-001': disponible,
      'GET /alumnos?buscar=mar': alumnos,
      'POST /prestamos': { id: 50 },
    })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)

    expect(w.text()).toContain('Laptop #001')
    expect(w.text()).not.toContain('Confirmar devolución') // CA-08
    expect(w.findComponent({ name: 'QrcodeStream' }).exists()).toBe(false) // cámara apagada
    expect(boton(w, 'Registrar préstamo').element.disabled).toBe(true) // CA-11

    await elegirAlumno(w)
    await w.get('textarea').setValue('  Con cargador ')
    expect(boton(w, 'Registrar préstamo').element.disabled).toBe(false)
    await w.get('form').trigger('submit')
    await esperar()

    expect(llamadas.at(-1)).toMatchObject({
      clave: 'POST /prestamos',
      body: { equipoId: 7, alumnoId: 3, fechaLimite: sumarDias(hoyHermosillo(), 7), observaciones: 'Con cargador' },
    })
    expect(w.get('.toast').text()).toBe('Préstamo registrado')
    expect(w.findComponent({ name: 'QrcodeStream' }).exists()).toBe(true)
  })

  it('no busca en cada tecla ni deja elegir cuentas desactivadas', async () => {
    const llamadas = simularApi({ 'GET /equipos/qr/LAP-001': disponible, 'GET /alumnos?buscar=mar': alumnos })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    for (const texto of ['m', 'ma', 'mar']) await w.get('#buscar-alumno').setValue(texto)
    await vi.advanceTimersByTimeAsync(300)
    await esperar()

    expect(llamadas.filter((l) => l.clave.includes('buscar'))).toHaveLength(1)
    const opciones = w.findAll('.resultados-alumnos button')
    expect(opciones.map((o) => o.element.disabled)).toEqual([false, true])
  })

  it('no permite una fecha límite anterior a hoy (R5)', async () => {
    simularApi({ 'GET /equipos/qr/LAP-001': disponible, 'GET /alumnos?buscar=mar': alumnos })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    await elegirAlumno(w)
    const fecha = w.get('input[type=date]')
    expect(fecha.attributes('min')).toBe(hoyHermosillo())
    await fecha.setValue(sumarDias(hoyHermosillo(), -1))
    expect(boton(w, 'Registrar préstamo').element.disabled).toBe(true)
    await fecha.setValue(hoyHermosillo())
    expect(boton(w, 'Registrar préstamo').element.disabled).toBe(false)
  })

  it('si otro celular lo prestó antes (409) muestra el mensaje y conserva el formulario (CA-13)', async () => {
    simularApi({
      'GET /equipos/qr/LAP-001': disponible,
      'GET /alumnos?buscar=mar': alumnos,
      'POST /prestamos': error(409, 'El equipo ya está prestado.'),
    })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    await elegirAlumno(w)
    await w.get('form').trigger('submit')
    await esperar()
    expect(w.get('form .mensaje.error').text()).toBe('El equipo ya está prestado.')
    expect(w.get('form').text()).toContain('María López')
  })
})

describe('devolución', () => {
  it('muestra el préstamo activo y registra la devolución una sola vez', async () => {
    const llamadas = simularApi({ 'GET /equipos/qr/LAP-001': prestado, 'POST /prestamos/31/devolucion': { id: 31 } })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)

    for (const texto of ['María López', '08/11/2026', 'Vencido', 'Con cargador']) expect(w.text()).toContain(texto)
    expect(w.text()).not.toContain('Registrar préstamo') // CA-14

    // Dos toques seguidos: solo se envía una petición (CA-21).
    const confirmar = boton(w, 'Confirmar devolución')
    confirmar.element.click()
    confirmar.element.click()
    await esperar()
    expect(llamadas.filter((l) => l.clave === 'POST /prestamos/31/devolucion')).toHaveLength(1)
    expect(w.get('.toast').text()).toBe('Devolución registrada')
  })

  it('si ya se había devuelto desde otro celular (409) muestra el mensaje (CA-16)', async () => {
    simularApi({
      'GET /equipos/qr/LAP-001': prestado,
      'POST /prestamos/31/devolucion': error(409, 'El préstamo ya fue devuelto.'),
    })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    await boton(w, 'Confirmar devolución').trigger('click')
    await esperar()
    expect(w.get('.mensaje.error').text()).toBe('El préstamo ya fue devuelto.')
  })

  it('sin conexión se desactiva y al volver la red se reactiva (CA-22)', async () => {
    simularApi({ 'GET /equipos/qr/LAP-001': prestado })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    cambiarConexion(false)
    await esperar()
    expect(boton(w, 'Confirmar devolución').element.disabled).toBe(true)
    expect(w.get('.sin-conexion').text()).toContain('Sin conexión')

    cambiarConexion(true)
    await esperar()
    expect(boton(w, 'Confirmar devolución').element.disabled).toBe(false)
    expect(w.find('.sin-conexion').exists()).toBe(false)
  })
})

it('un código inexistente muestra el error y permite escanear otro (CA-06)', async () => {
  simularApi({ 'GET /equipos/qr/NO%2FEXISTE': error(404, 'No hay ningún equipo con el código NO/EXISTE.') })
  const w = await abrirApp('/escanear', 'admin')
  await escanear(w, 'no/existe')
  expect(w.get('.mensaje.error').text()).toContain('No hay ningún equipo')
  await boton(w, 'Escanear otro').trigger('click')
  expect(w.findComponent({ name: 'QrcodeStream' }).exists()).toBe(true)
})
