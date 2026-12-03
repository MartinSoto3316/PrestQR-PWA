import { describe, expect, it } from 'vitest'
import { iniciales, normalizar } from '@/utils/texto'

describe('iniciales', () => {
  it.each([
    ['Rodrigo Pérez López', 'RP'],
    ['  maría   lópez ', 'ML'],
    ['Ana', 'A'],
    ['', ''],
    [undefined, ''],
  ])('de %o son "%s"', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado)
  })
})

describe('normalizar', () => {
  it('quita acentos y mayúsculas', () => {
    expect(normalizar('JOSÉ Núñez')).toBe('jose nunez')
  })

  it('acepta un valor sin definir', () => {
    expect(normalizar(undefined)).toBe('')
  })
})
