import { describe, expect, it, vi } from 'vitest'
import { abrirApp, boton, error, esperar, esperarRuta, rutaActual, simularApi } from './ayudas'

const laptop = { id: 1, codigoQr: 'LAP-001', nombre: 'Laptop #001', modelo: 'Dell', estado: 'disponible' }
const camara = { id: 2, codigoQr: 'CAM-001', nombre: 'Cámara Canon', modelo: null, estado: 'prestado' }
const jose = { id: 3, nombre: 'José Núñez', matricula: '1223100123', email: 'jose@uts.edu.mx', carrera: 'Software', activo: true }
const ana = { id: 4, nombre: 'Ana Ruiz', matricula: '1223100124', email: 'ana@uts.edu.mx', carrera: null, activo: false }
const prestamo = {
  id: 9, estado: 'activo', vencido: true, equipoId: 2, equipoNombre: 'Cámara Canon', equipoCodigoQr: 'CAM-001',
  alumnoId: 3, alumnoNombre: 'José Núñez', alumnoMatricula: '1223100123',
  fechaPrestamo: '2026-11-01T18:00:00Z', fechaLimite: '2026-11-08', fechaDevolucion: null, observaciones: null,
}
const filas = (w) => w.findAll('.lista .fila strong').map((f) => f.text())

describe('equipos', () => {
  it('filtra por estado y por nombre o código', async () => {
    simularApi({ 'GET /equipos': [laptop, camara] })
    const w = await abrirApp('/equipos', 'admin')
    expect(filas(w)).toEqual(['Laptop #001', 'Cámara Canon'])

    await boton(w, 'Prestados').trigger('click')
    expect(filas(w)).toEqual(['Cámara Canon'])

    await w.get('.buscador').setValue('lap')
    expect(w.text()).toContain('Ningún equipo coincide')

    await boton(w, 'Todos').trigger('click')
    expect(filas(w)).toEqual(['Laptop #001'])
  })

  it('el alta valida el código y lleva al detalle con su QR', async () => {
    const llamadas = simularApi({
      'POST /equipos': { ...laptop, modelo: null },
      'GET /equipos/1': { ...laptop, modelo: null },
      'GET /prestamos?equipoId=1': [],
    })
    const w = await abrirApp('/equipos/nuevo', 'admin')
    // Sin los <input type="file"> ocultos de la foto (cámara y galería).
    const [codigo, nombre] = w.findAll('input:not([type="file"])')
    await nombre.setValue(' Laptop #001 ')
    for (const invalido of ['AB', 'LAP 001', 'LAP_001']) {
      await codigo.setValue(invalido)
      expect(boton(w, 'Registrar equipo').element.disabled, invalido).toBe(true)
    }
    await codigo.setValue('LAP-001')
    await w.get('form').trigger('submit')
    await esperarRuta('equipo-detalle')

    expect(llamadas[0].body).toEqual({ codigoQr: 'LAP-001', nombre: 'Laptop #001', modelo: null })
    // Generar el QR tarda un poco; el historial se pide después.
    await vi.waitFor(() => expect(llamadas.at(-1).clave).toBe('GET /prestamos?equipoId=1'))
    expect(w.get('.qr-imagen').attributes('src')).toContain('data:image/png')
  })

  it('no elimina si se cancela, y muestra el 409 si tiene préstamos', async () => {
    const llamadas = simularApi({
      'GET /equipos/2': camara,
      'GET /prestamos?equipoId=2': [prestamo],
      'DELETE /equipos/2': error(409, 'El equipo tiene préstamos registrados.'),
    })
    const w = await abrirApp('/equipos/2', 'admin')
    await vi.waitFor(() => expect(w.get('.lista').text()).toContain('José Núñez'))

    window.confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
    await boton(w, 'Eliminar').trigger('click')
    expect(llamadas.some((l) => l.clave.startsWith('DELETE'))).toBe(false)

    await boton(w, 'Eliminar').trigger('click')
    await esperar()
    expect(w.get('.toast.error').text()).toBe('El equipo tiene préstamos registrados.')
    expect(rutaActual()).toBe('equipo-detalle')
  })
})

describe('alumnos', () => {
  it('busca sin importar acentos y filtra las cuentas desactivadas', async () => {
    simularApi({ 'GET /alumnos': [jose, ana] })
    const w = await abrirApp('/alumnos', 'admin')
    await w.get('.buscador').setValue('jose nunez')
    expect(filas(w)).toEqual(['José Núñez'])

    await w.get('.buscador').setValue('')
    await boton(w, 'Desactivados').trigger('click')
    expect(filas(w)).toEqual(['Ana Ruiz'])
  })

  it('el alta exige correo válido y contraseña de 8 caracteres', async () => {
    const llamadas = simularApi({ 'POST /alumnos': jose, 'GET /alumnos/3': jose, 'GET /alumnos/3/prestamos': [] })
    const w = await abrirApp('/alumnos/nuevo', 'admin')
    const [nombre, matricula, email, , password] = w.findAll('input')
    const guardar = () => boton(w, 'Registrar alumno').element
    await nombre.setValue('José Núñez')
    await matricula.setValue('1223100123')
    await email.setValue('correo-malo')
    await password.setValue('12345678')
    expect(guardar().disabled).toBe(true)
    await email.setValue('Jose@UTS.edu.mx')
    await password.setValue('1234567')
    expect(guardar().disabled).toBe(true)
    await password.setValue('12345678')
    expect(guardar().disabled).toBe(false)

    await w.get('form').trigger('submit')
    await esperarRuta('alumno-detalle')
    expect(llamadas[0].body).toEqual({
      nombre: 'José Núñez', matricula: '1223100123', email: 'jose@uts.edu.mx', carrera: null, password: '12345678',
    })
  })

  it('desactiva la cuenta desde el detalle', async () => {
    const llamadas = simularApi({
      'GET /alumnos/3': jose,
      'GET /alumnos/3/prestamos': [prestamo],
      'PATCH /alumnos/3/activo': { ...jose, activo: false },
    })
    const w = await abrirApp('/alumnos/3', 'admin')
    expect(w.text()).toContain('1 vencido')
    window.confirm = vi.fn().mockReturnValue(true)
    await boton(w, 'Desactivar').trigger('click')
    await esperar()
    expect(llamadas.at(-1).body).toEqual({ activo: false })
    expect(w.get('.perfil').text()).toContain('Cuenta desactivada')
  })

  it('las opciones de la foto aparecen al tocarla y se cierran con Esc, fuera o al elegir', async () => {
    simularApi({ 'GET /alumnos/3': jose, 'GET /alumnos/3/prestamos': [] })
    const w = await abrirApp('/alumnos/3', 'admin')
    const foto = w.get('button[aria-haspopup="menu"]')
    const menu = () => w.get('[role="menu"]')
    expect(menu().isVisible()).toBe(false)

    await foto.trigger('click')
    expect(menu().isVisible()).toBe(true)
    expect(foto.attributes('aria-expanded')).toBe('true')
    expect(menu().findAll('button').map((b) => b.text())).toEqual(['Tomar foto', 'Elegir de la galería'])

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await esperar()
    expect(menu().isVisible()).toBe(false)

    await foto.trigger('click')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await esperar()
    expect(menu().isVisible()).toBe(false)

    await foto.trigger('click')
    await boton(w, 'Elegir de la galería').trigger('click')
    expect(menu().isVisible()).toBe(false)
  })
})

describe('préstamos', () => {
  it('cada filtro consulta a la API y queda en la URL', async () => {
    const llamadas = simularApi({ 'GET /prestamos?estado=activo': [prestamo], 'GET /prestamos?vencidos=true': [] })
    const w = await abrirApp('/prestamos', 'admin')
    expect(filas(w)).toEqual(['José Núñez'])
    await boton(w, 'Vencidos').trigger('click')
    await esperar()
    expect(w.text()).toContain('No hay préstamos vencidos')
    expect(window.location.hash).toBe('#/prestamos?filtro=vencidos')
    expect(llamadas).toHaveLength(2)
  })

  it('descarta la respuesta de un filtro anterior que llega tarde', async () => {
    let responderTarde
    simularApi({
      'GET /prestamos?estado=activo': () => new Promise((r) => { responderTarde = r }),
      'GET /prestamos?estado=completado': [{ ...prestamo, alumnoNombre: 'Ya devuelto', estado: 'completado', vencido: false }],
    })
    const w = await abrirApp('/prestamos', 'admin')
    await boton(w, 'Historial').trigger('click')
    await esperar()
    expect(filas(w)).toEqual(['Ya devuelto'])
    responderTarde([prestamo])
    await esperar()
    expect(filas(w)).toEqual(['Ya devuelto'])
  })

  it.each([
    // 06:00 UTC del día 9 son las 23:00 del día 8 (la fecha límite) en Hermosillo.
    ['2026-11-09T06:00:00Z', 'Devuelto a tiempo'],
    ['2026-11-10T18:00:00Z', 'Devuelto con 2 días de retraso'],
  ])('devuelto el %s: "%s"', async (fechaDevolucion, texto) => {
    simularApi({ 'GET /prestamos/9': { ...prestamo, estado: 'completado', vencido: false, fechaDevolucion } })
    const w = await abrirApp('/prestamos/9', 'admin')
    expect(w.get('.situacion').text()).toBe(texto)
  })
})

describe('dashboard', () => {
  it('muestra los totales de la API', async () => {
    simularApi({
      'GET /estadisticas': {
        equipos: { disponibles: 6, prestados: 2 },
        prestamos: { activos: 2, vencidos: 1, esteMes: 5 },
        topEquipos: [{ nombre: 'Laptop #001', veces: 4 }],
        prestamosPorMes: [{ mes: '2026-11', cantidad: 3 }, { mes: '2026-12', cantidad: 5 }],
      },
    })
    const w = await abrirApp('/dashboard', 'admin')
    expect(w.get('.d-anillo-num').text()).toBe('8')
    expect(w.get('.d-uso-texto').text()).toContain('25%')
    expect(w.findAll('.d-ind-valor').map((v) => v.text())).toEqual(['2', '1', '5', '4'])
    expect(w.text()).toContain('+2 frente al mes anterior')
    expect(w.text()).toContain('1 préstamo pasó su fecha límite')
  })

  it('si falla, permite reintentar', async () => {
    let intentos = 0
    simularApi({
      'GET /estadisticas': () =>
        ++intentos === 1 ? error(500, 'Error interno') : { equipos: { disponibles: 3, prestados: 0 } },
    })
    const w = await abrirApp('/dashboard', 'admin')
    expect(w.get('.d-error').text()).toContain('Error interno')
    await boton(w, 'Reintentar').trigger('click')
    await esperar()
    expect(w.find('.d-error').exists()).toBe(false)
    expect(w.get('.d-anillo-num').text()).toBe('3')
  })
})
