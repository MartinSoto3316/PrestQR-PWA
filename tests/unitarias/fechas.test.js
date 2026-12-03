import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { diasEntre, formatearFecha, formatearFechaHora, hoyHermosillo, sumarDias } from '@/utils/fechas'

describe('hoyHermosillo', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('sigue en el día anterior cuando en UTC ya es el siguiente', () => {
    vi.setSystemTime('2026-12-02T06:59:00Z') // 23:59 del día 1 en Hermosillo (UTC-7)
    expect(hoyHermosillo()).toBe('2026-12-01')
  })

  it('cambia de día a la medianoche de Hermosillo', () => {
    vi.setSystemTime('2026-12-02T07:00:00Z')
    expect(hoyHermosillo()).toBe('2026-12-02')
  })
})

describe('sumarDias', () => {
  it.each([
    ['2026-12-02', 7, '2026-12-09'],
    ['2026-12-28', 7, '2027-01-04'],
    ['2028-02-28', 1, '2028-02-29'], // bisiesto
    ['2026-03-01', -1, '2026-02-28'],
    ['2026-12-02', 0, '2026-12-02'],
  ])('%s + %i días = %s', (fecha, dias, esperado) => {
    expect(sumarDias(fecha, dias)).toBe(esperado)
  })
})

describe('diasEntre', () => {
  it.each([
    ['2026-12-02', '2026-12-05', 3],
    ['2026-12-05', '2026-12-02', -3],
    ['2026-12-02', '2026-12-02', 0],
    ['2026-12-31', '2027-01-01', 1],
  ])('de %s a %s hay %i', (desde, hasta, esperado) => {
    expect(diasEntre(desde, hasta)).toBe(esperado)
  })
})

describe('formatearFecha', () => {
  it('lee la fecha límite (sin hora) tal cual, sin correr un día', () => {
    expect(formatearFecha('2026-12-02')).toBe('02/12/2026')
  })

  it('convierte una fecha con hora a la zona de Hermosillo', () => {
    expect(formatearFecha('2026-12-02T03:00:00Z')).toBe('01/12/2026')
  })

  it.each([null, undefined, ''])('devuelve texto vacío con %o', (valor) => {
    expect(formatearFecha(valor)).toBe('')
  })
})

describe('formatearFechaHora', () => {
  it('incluye la hora de Hermosillo', () => {
    const texto = formatearFechaHora('2026-12-02T18:30:00Z')
    expect(texto).toContain('02/12/2026')
    expect(texto).toContain('11:30')
  })

  it('no inventa una hora si el valor solo tiene fecha', () => {
    expect(formatearFechaHora('2026-12-02')).toBe('02/12/2026')
  })

  it('devuelve texto vacío si no hay valor', () => {
    expect(formatearFechaHora(null)).toBe('')
  })
})
