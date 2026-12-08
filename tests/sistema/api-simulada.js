// API de mentira para las pruebas de sistema: guarda los datos en memoria y aplica las reglas
// de negocio R1–R5 y R7 (docs/PROJECT_CONTEXT.md). Así las pruebas no dependen de Render
// ni modifican los datos reales. Si cambia el contrato de la API, hay que actualizarla.
import { createServer } from 'node:http'
import { hoyHermosillo, sumarDias } from '../../src/utils/fechas.js'

const PUERTO = Number(process.env.PUERTO_API ?? 5279)

let bd

function reiniciar() {
  const hoy = hoyHermosillo()
  bd = {
    usuarios: [
      { id: 1, nombre: 'Encargado', email: 'admin@prueba.mx', password: 'admin12345', rol: 'admin' },
      { id: 2, nombre: 'María López', email: 'maria@prueba.mx', password: 'alumno12345', rol: 'alumno', alumnoId: 1 },
    ],
    alumnos: [
      { id: 1, nombre: 'María López', matricula: '1223100123', email: 'maria@prueba.mx', carrera: 'Software', activo: true },
      { id: 2, nombre: 'Mario Ruiz', matricula: '1223100124', email: 'mario@prueba.mx', carrera: null, activo: false },
    ],
    equipos: [
      { id: 1, codigoQr: 'LAP-001', nombre: 'Laptop #001', modelo: 'Dell Latitude' },
      { id: 2, codigoQr: 'CAM-001', nombre: 'Cámara Canon', modelo: null },
    ],
    prestamos: [
      {
        id: 1, equipoId: 2, alumnoId: 1, estado: 'activo', observaciones: null, fechaDevolucion: null,
        fechaPrestamo: `${sumarDias(hoy, -10)}T18:00:00Z`, fechaLimite: sumarDias(hoy, -3),
      },
    ],
  }
}
reiniciar()

class ErrorApi extends Error {
  constructor(status, detail) {
    super(detail)
    this.status = status
  }
}

const siguienteId = (lista) => Math.max(0, ...lista.map((x) => x.id)) + 1
const prestamoActivoDe = (equipoId) => bd.prestamos.find((p) => p.equipoId === equipoId && p.estado === 'activo')
const verEquipo = (e) => ({ ...e, estado: prestamoActivoDe(e.id) ? 'prestado' : 'disponible' })

function verPrestamo(p) {
  const equipo = bd.equipos.find((e) => e.id === p.equipoId)
  const alumno = bd.alumnos.find((a) => a.id === p.alumnoId)
  return {
    ...p,
    vencido: p.estado === 'activo' && p.fechaLimite < hoyHermosillo(),
    equipoNombre: equipo.nombre, equipoCodigoQr: equipo.codigoQr,
    alumnoNombre: alumno.nombre, alumnoMatricula: alumno.matricula,
  }
}

function buscar(lista, id, mensaje) {
  const encontrado = lista.find((x) => x.id === Number(id))
  if (!encontrado) throw new ErrorApi(404, mensaje)
  return encontrado
}

const sesion = (u) => {
  const { password: _, ...usuario } = u
  return { token: `token-${u.id}`, expiraEn: new Date(Date.now() + 8 * 3_600_000).toISOString(), usuario }
}

// [método, ruta, rol requerido (null = pública), acción({ params, query, body, usuario })]
const rutas = [
  ['POST', /^\/pruebas\/reiniciar$/, null, () => { reiniciar(); return null }],
  ['POST', /^\/auth\/login$/, null, ({ body }) => {
    const usuario = bd.usuarios.find((u) => u.email === body.email && u.password === body.password)
    if (!usuario) throw new ErrorApi(401, 'Correo o contraseña incorrectos.')
    return sesion(usuario)
  }],
  ['GET', /^\/auth\/me$/, 'cualquiera', ({ usuario }) => sesion(usuario).usuario],

  ['GET', /^\/estadisticas$/, 'admin', () => {
    const prestados = bd.equipos.filter((e) => prestamoActivoDe(e.id)).length
    const vistas = bd.prestamos.map(verPrestamo)
    return {
      equipos: { disponibles: bd.equipos.length - prestados, prestados },
      prestamos: { activos: prestados, vencidos: vistas.filter((p) => p.vencido).length, esteMes: vistas.length },
      topEquipos: [], prestamosPorMes: [],
    }
  }],

  ['GET', /^\/equipos$/, 'admin', () => bd.equipos.map(verEquipo)],
  ['POST', /^\/equipos$/, 'admin', ({ body }) => {
    if (bd.equipos.some((e) => e.codigoQr === body.codigoQr)) throw new ErrorApi(409, `Ya existe un equipo con el código ${body.codigoQr}.`)
    const equipo = { id: siguienteId(bd.equipos), ...body }
    bd.equipos.push(equipo)
    return verEquipo(equipo)
  }],
  ['GET', /^\/equipos\/qr\/([^/]+)$/, 'admin', ({ params: [codigo] }) => {
    const equipo = bd.equipos.find((e) => e.codigoQr === codigo)
    if (!equipo) throw new ErrorApi(404, `No hay ningún equipo con el código ${codigo}.`)
    const activo = prestamoActivoDe(equipo.id)
    return {
      equipo: verEquipo(equipo),
      prestamoActivo: activo ? verPrestamo(activo) : null,
      accionPermitida: activo ? 'devolver' : 'prestar',
    }
  }],
  ['GET', /^\/equipos\/(\d+)$/, 'admin', ({ params: [id] }) => verEquipo(buscar(bd.equipos, id, 'Equipo no encontrado.'))],

  ['GET', /^\/alumnos$/, 'admin', ({ query }) => {
    const texto = (query.get('buscar') ?? '').toLowerCase()
    return bd.alumnos.filter((a) => a.nombre.toLowerCase().includes(texto) || a.matricula.includes(texto))
  }],
  ['GET', /^\/alumnos\/(\d+)$/, 'admin', ({ params: [id] }) => buscar(bd.alumnos, id, 'Alumno no encontrado.')],
  ['GET', /^\/alumnos\/(\d+)\/prestamos$/, 'admin', ({ params: [id] }) =>
    bd.prestamos.filter((p) => p.alumnoId === Number(id)).map(verPrestamo)],

  ['GET', /^\/prestamos$/, 'admin', ({ query }) => bd.prestamos.map(verPrestamo).filter((p) =>
    (!query.get('estado') || p.estado === query.get('estado')) &&
    (!query.get('vencidos') || p.vencido) &&
    (!query.get('equipoId') || p.equipoId === Number(query.get('equipoId'))))],
  ['POST', /^\/prestamos$/, 'admin', ({ body }) => {
    buscar(bd.equipos, body.equipoId, 'Equipo no encontrado.')
    buscar(bd.alumnos, body.alumnoId, 'Alumno no encontrado.')
    if (prestamoActivoDe(body.equipoId)) throw new ErrorApi(409, 'El equipo ya está prestado.')
    if (body.fechaLimite < hoyHermosillo()) throw new ErrorApi(400, 'La fecha límite no puede ser anterior a hoy.')
    const prestamo = {
      id: siguienteId(bd.prestamos), ...body,
      estado: 'activo', fechaPrestamo: new Date().toISOString(), fechaDevolucion: null,
    }
    bd.prestamos.push(prestamo)
    return verPrestamo(prestamo)
  }],
  ['POST', /^\/prestamos\/(\d+)\/devolucion$/, 'admin', ({ params: [id], body }) => {
    const prestamo = buscar(bd.prestamos, id, 'Préstamo no encontrado.')
    if (prestamo.estado !== 'activo') throw new ErrorApi(409, 'El préstamo ya fue devuelto.')
    // Igual que la API: la hora que manda la app (devolución hecha sin conexión), acotada entre
    // la fecha del préstamo y ahora. Sin cuerpo, la hora del servidor.
    const ahora = Date.now()
    const enviada = body?.fechaDevolucion ? new Date(body.fechaDevolucion).getTime() : ahora
    const fecha = Math.max(new Date(prestamo.fechaPrestamo).getTime(), Math.min(enviada, ahora))
    Object.assign(prestamo, { estado: 'completado', fechaDevolucion: new Date(fecha).toISOString() })
    return verPrestamo(prestamo)
  }],

  ['GET', /^\/mis-prestamos$/, 'alumno', ({ query, usuario }) => bd.prestamos
    .filter((p) => p.alumnoId === usuario.alumnoId && p.estado === query.get('estado')).map(verPrestamo)],
  ['GET', /^\/notificaciones$/, 'alumno', () => []],
  ['GET', /^\/notificaciones\/clave-publica$/, 'alumno', () => ({ clavePublica: null })],
]

async function leerCuerpo(req) {
  let texto = ''
  for await (const parte of req) texto += parte
  return texto ? JSON.parse(texto) : undefined
}

createServer(async (req, res) => {
  const responder = (status, cuerpo) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(cuerpo === undefined ? undefined : JSON.stringify(cuerpo))
  }
  try {
    const url = new URL(req.url, 'http://localhost')
    const ruta = decodeURIComponent(url.pathname.replace(/^\/api/, ''))
    if (ruta === '/salud') return responder(200, { ok: true })

    const definida = rutas.find(([metodo, patron]) => metodo === req.method && patron.test(ruta))
    if (!definida) throw new ErrorApi(501, `La API simulada no tiene ${req.method} ${ruta}`)
    const [, patron, rol, accion] = definida

    const usuario = bd.usuarios.find((u) => req.headers.authorization === `Bearer token-${u.id}`)
    if (rol && !usuario) throw new ErrorApi(401, 'Inicia sesión.')
    if (rol && rol !== 'cualquiera' && usuario.rol !== rol) throw new ErrorApi(403, 'No tienes permiso.')

    const resultado = accion({
      params: patron.exec(ruta).slice(1), query: url.searchParams, body: await leerCuerpo(req), usuario,
    })
    if (resultado === null) responder(204)
    else responder(200, resultado)
  } catch (e) {
    responder(e.status ?? 500, { detail: e.message })
  }
}).listen(PUERTO, '127.0.0.1', () => console.log(`API simulada en http://127.0.0.1:${PUERTO}`))
