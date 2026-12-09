import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Web Audio falso: registra el tono que se arma.
function audioFalso() {
  const registro = { contextos: 0, osciladores: [] }
  class Contexto {
    constructor() {
      registro.contextos++
      this.state = 'running'
      this.currentTime = 0
      this.destination = {}
    }
    createOscillator() {
      const o = { type: null, frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() }
      registro.osciladores.push(o)
      return o
    }
    createGain() {
      return { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }
    }
    resume() { return Promise.resolve() }
  }
  return { Contexto, registro }
}

let avisarLectura
beforeEach(async () => {
  vi.resetModules() // cada prueba empieza sin AudioContext creado
  ;({ avisarLectura } = await import('@/utils/avisoLectura'))
})
afterEach(() => vi.unstubAllGlobals())

describe('avisarLectura', () => {
  it('hace un ding de dos notas que suben y vibra 100 ms', () => {
    const { Contexto, registro } = audioFalso()
    vi.stubGlobal('AudioContext', Contexto)
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { ...navigator, vibrate })

    avisarLectura()
    const notas = registro.osciladores.map((o) => ({
      tipo: o.type, frecuencia: o.frequency.value, inicio: o.start.mock.calls[0][0],
    }))
    expect(notas).toEqual([
      { tipo: 'sine', frecuencia: 880, inicio: 0 },
      { tipo: 'sine', frecuencia: 1320, inicio: 0.1 },
    ])
    expect(vibrate).toHaveBeenCalledWith(100)
  })

  it('reutiliza el mismo AudioContext en cada lectura', () => {
    const { Contexto, registro } = audioFalso()
    vi.stubGlobal('AudioContext', Contexto)
    avisarLectura()
    avisarLectura()
    expect(registro.contextos).toBe(1)
    expect(registro.osciladores).toHaveLength(4) // dos notas por lectura
  })

  it('no falla si el dispositivo no tiene audio ni vibración (por ejemplo, iPhone)', () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    vi.stubGlobal('navigator', { ...navigator, vibrate: undefined })
    expect(() => avisarLectura()).not.toThrow()
  })

  it('no falla si el navegador bloquea el audio', () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('NotAllowedError') } })
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { ...navigator, vibrate })
    expect(() => avisarLectura()).not.toThrow()
    expect(vibrate).toHaveBeenCalled() // la vibración sí se intenta
  })
})
