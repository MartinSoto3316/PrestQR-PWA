import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-qrcode-reader', () => ({
  QrcodeStream: { name: 'QrcodeStream', emits: ['detect', 'camera-on', 'error'], template: '<div><slot /></div>' },
}))

import { abrirApp, boton, error, esperar, simularApi as simularApiBase } from './ayudas'
import { hoyHermosillo, sumarDias } from '@/utils/fechas'

// Al abrir Escanear con red se guarda una copia de los préstamos activos (para devolver sin red).
const simularApi = (rutas) => simularApiBase({ 'GET /prestamos?estado=activo': [], ...rutas })

const equipo = { id: 7, codigoQr: 'LAP-001', nombre: 'Laptop #001', modelo: 'Dell', estado: 'disponible' }
const disponible = { equipo, prestamoActivo: null, accionPermitida: 'prestar' }
const prestado = {
  equipo: { ...equipo, estado: 'prestado' },
  accionPermitida: 'devolver',
  prestamoActivo: {
    id: 31, equipoId: 7, equipoCodigoQr: 'LAP-001', equipoNombre: 'Laptop #001', alumnoNombre: 'María López', alumnoMatricula: '1223100123', vencido: true,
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

  it('sin conexión se guarda con la hora real y se envía al volver la red (CA-22, D-A6)', async () => {
    const llamadas = simularApi({ 'GET /equipos/qr/LAP-001': prestado, 'POST /prestamos/31/devolucion': { id: 31 } })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    cambiarConexion(false)
    await esperar()
    expect(w.get('.sin-conexion').text()).toContain('Sin conexión')
    expect(w.text()).toContain('se guarda en el celular')

    const antes = Date.now()
    await boton(w, 'Confirmar devolución').trigger('click')
    await esperar()
    expect(llamadas.some((l) => l.clave.startsWith('POST'))).toBe(false)
    expect(w.get('.toast').text()).toBe('Devolución guardada: se enviará al volver la conexión')
    expect(w.get('.aviso-pendientes').text()).toContain('1 devolución guardada sin enviar')
    expect(w.findComponent({ name: 'QrcodeStream' }).exists()).toBe(true)

    // El mismo equipo otra vez: no se ofrece devolverlo dos veces.
    await escanear(w)
    expect(w.text()).toContain('Por enviar')
    expect(w.findAll('button').some((b) => b.text() === 'Confirmar devolución')).toBe(false)

    cambiarConexion(true)
    await esperar()
    const envio = llamadas.find((l) => l.clave === 'POST /prestamos/31/devolucion')
    // Se manda la hora en que se confirmó, no la hora en que volvió la red.
    const fecha = new Date(envio.body.fechaDevolucion).getTime()
    expect(fecha).toBeGreaterThanOrEqual(antes - 1000)
    expect(fecha).toBeLessThanOrEqual(Date.now())
    expect(w.get('.toast').text()).toBe('Devolución sincronizada')
    expect(w.find('.aviso-pendientes').exists()).toBe(false)
    expect(JSON.parse(localStorage.getItem('prestqr.devolucionesPendientes'))).toEqual([])
  })

  it('sin red encuentra el préstamo en la copia guardada al abrir Escanear', async () => {
    const llamadas = simularApi({ 'GET /prestamos?estado=activo': [prestado.prestamoActivo] })
    const w = await abrirApp('/escanear', 'admin')
    cambiarConexion(false)
    await escanear(w, 'lap-001')

    expect(llamadas.some((l) => l.clave.startsWith('GET /equipos/qr'))).toBe(false)
    expect(w.text()).toContain('Laptop #001')
    expect(w.text()).toContain('Datos guardados en el celular')
    expect(boton(w, 'Confirmar devolución').element.disabled).toBe(false)
  })

  it('sin red, un equipo que no aparece como prestado explica que prestar necesita conexión', async () => {
    simularApi({ 'GET /equipos/qr/ARD-001': () => { throw new TypeError('Failed to fetch') } })
    const w = await abrirApp('/escanear', 'admin')
    cambiarConexion(false)
    await escanear(w, 'ARD-001')
    expect(w.get('.mensaje.error').text()).toContain('Para prestar se necesita conexión')
  })

  it('con mala señal (la petición no llega) también se guarda para después', async () => {
    simularApi({
      'GET /equipos/qr/LAP-001': prestado,
      'POST /prestamos/31/devolucion': () => { throw new TypeError('Failed to fetch') },
    })
    const w = await abrirApp('/escanear', 'admin')
    await escanear(w)
    await boton(w, 'Confirmar devolución').trigger('click')
    await esperar()
    expect(w.get('.toast').text()).toBe('Devolución guardada: se enviará al volver la conexión')
    expect(w.get('.aviso-pendientes').exists()).toBe(true)
  })
})

describe('sincronización de devoluciones guardadas', () => {
  const guardada = (prestamoId) => ({
    prestamoId, fechaDevolucion: '2026-12-08T17:30:00.000Z',
    equipoNombre: 'Laptop #001', equipoCodigoQr: 'LAP-001', alumnoNombre: 'María López', rechazo: null,
  })
  const guardar = (...lista) => localStorage.setItem('prestqr.devolucionesPendientes', JSON.stringify(lista))

  it('al abrir la app se envían; un 409 (ya devuelta) cuenta como enviada', async () => {
    guardar(guardada(31), guardada(32))
    const llamadas = simularApi({
      'POST /prestamos/31/devolucion': { id: 31 },
      'POST /prestamos/32/devolucion': error(409, 'El préstamo 32 ya fue devuelto.'),
    })
    const w = await abrirApp('/escanear', 'admin')
    await esperar()
    expect(llamadas.filter((l) => l.clave.startsWith('POST')).map((l) => l.body))
      .toEqual([{ fechaDevolucion: '2026-12-08T17:30:00.000Z' }, { fechaDevolucion: '2026-12-08T17:30:00.000Z' }])
    expect(w.get('.toast').text()).toBe('2 devoluciones sincronizadas')
    expect(w.find('.avisos-sincronizacion').exists()).toBe(false)
  })

  it('si el servidor la rechaza queda a la vista hasta que el administrador la revisa', async () => {
    guardar(guardada(99))
    simularApi({ 'POST /prestamos/99/devolucion': error(404, 'El préstamo 99 no existe.') })
    const w = await abrirApp('/escanear', 'admin')
    await esperar()
    expect(w.get('.aviso-rechazo').text()).toContain('El préstamo 99 no existe.')
    await boton(w, 'Entendido').trigger('click')
    expect(w.find('.avisos-sincronizacion').exists()).toBe(false)
  })

  it('si el servidor no responde se conserva para reintentar', async () => {
    guardar(guardada(31))
    simularApi({ 'POST /prestamos/31/devolucion': error(503, 'Servicio no disponible.') })
    const w = await abrirApp('/escanear', 'admin')
    await esperar()
    expect(w.get('.aviso-pendientes').text()).toContain('1 devolución guardada sin enviar')
    expect(JSON.parse(localStorage.getItem('prestqr.devolucionesPendientes'))).toHaveLength(1)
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
