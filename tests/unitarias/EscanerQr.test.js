import { beforeEach, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

// La cámara se sustituye por un componente vacío al que se le disparan los eventos a mano.
vi.mock('vue-qrcode-reader', () => ({
  QrcodeStream: { name: 'QrcodeStream', props: ['paused'], emits: ['detect', 'camera-on', 'error'], template: '<div><slot /></div>' },
}))

// El pip y la vibración se prueban aparte (avisoLectura.test.js); aquí solo importa cuándo se piden.
vi.mock('@/utils/avisoLectura', () => ({ avisarLectura: vi.fn() }))

import EscanerQr from '@/components/EscanerQr.vue'
import { avisarLectura } from '@/utils/avisoLectura'

beforeEach(() => avisarLectura.mockClear())

const camara = (w) => w.findComponent({ name: 'QrcodeStream' })

it('emite el código leído, sin espacios y en mayúsculas', () => {
  const w = mount(EscanerQr)
  camara(w).vm.$emit('detect', [{ rawValue: ' lap-001 ' }])
  expect(w.emitted('codigo')).toEqual([['LAP-001']])
})

it('no procesa dos veces el mismo QR y pausa la cámara', async () => {
  const w = mount(EscanerQr)
  camara(w).vm.$emit('detect', [{ rawValue: 'LAP-001' }])
  camara(w).vm.$emit('detect', [{ rawValue: 'LAP-001' }])
  await w.vm.$nextTick()
  expect(w.emitted('codigo')).toHaveLength(1)
  expect(camara(w).props('paused')).toBe(true)
  expect(avisarLectura).toHaveBeenCalledOnce() // un solo pip
})

it('ignora lecturas vacías', () => {
  const w = mount(EscanerQr)
  camara(w).vm.$emit('detect', [])
  camara(w).vm.$emit('detect', [{ rawValue: '  ' }])
  expect(w.emitted('codigo')).toBeUndefined()
  expect(avisarLectura).not.toHaveBeenCalled()
})

it('permite escribir el código a mano', async () => {
  const w = mount(EscanerQr)
  const boton = w.get('button[type=submit]')
  expect(boton.element.disabled).toBe(true)

  await w.get('#codigo-manual').setValue('lap-001 ')
  expect(boton.element.disabled).toBe(false)
  await w.get('form').trigger('submit')
  expect(w.emitted('codigo')).toEqual([['LAP-001']])
  expect(avisarLectura).not.toHaveBeenCalled() // a mano no suena
})

it.each([
  ['NotAllowedError', 'No se dio permiso para usar la cámara'],
  ['NotFoundError', 'no tiene cámara'],
  ['OtroError', 'No se pudo abrir la cámara (OtroError)'],
])('con %s explica el problema y deja la captura manual', async (name, mensaje) => {
  const w = mount(EscanerQr)
  camara(w).vm.$emit('error', { name })
  await w.vm.$nextTick()
  expect(w.get('.mensaje.error').text()).toContain(mensaje)
  expect(camara(w).exists()).toBe(false)
  expect(w.find('#codigo-manual').exists()).toBe(true)
})
