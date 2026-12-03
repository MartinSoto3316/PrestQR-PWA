import { expect, it } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import FilaPrestamo from '@/components/FilaPrestamo.vue'

const base = {
  id: 5, estado: 'activo', vencido: false,
  alumnoNombre: 'María López', equipoNombre: 'Laptop #001', equipoCodigoQr: 'LAP-001',
  fechaPrestamo: '2026-12-01T18:00:00Z', fechaLimite: '2026-12-08', fechaDevolucion: null,
}
const montar = (cambios = {}, props = {}) => mount(FilaPrestamo, {
  props: { prestamo: { ...base, ...cambios }, ...props },
  global: { stubs: { RouterLink: RouterLinkStub } },
})

it('un préstamo activo muestra la fecha límite y enlaza a su detalle', () => {
  const w = montar()
  expect(w.get('strong').text()).toBe('María López')
  expect(w.text()).toContain('Límite 08/12/2026')
  expect(w.get('.etiqueta').text()).toBe('Activo')
  expect(w.getComponent(RouterLinkStub).props('to')).toEqual({ name: 'prestamo-detalle', params: { id: 5 } })
})

it('un préstamo vencido se etiqueta como vencido', () => {
  expect(montar({ vencido: true }).get('.etiqueta').text()).toBe('Vencido')
})

it('un préstamo devuelto muestra la fecha de devolución', () => {
  const w = montar({ estado: 'completado', fechaDevolucion: '2026-12-05T18:00:00Z' })
  expect(w.text()).toContain('Devuelto 05/12/2026')
  expect(w.text()).not.toContain('Límite')
  expect(w.get('.etiqueta').text()).toBe('Devuelto')
})

it('sinAlumno muestra el equipo en lugar del nombre', () => {
  const w = montar({}, { sinAlumno: true })
  expect(w.get('strong').text()).toBe('Laptop #001')
  expect(w.text()).not.toContain('María López')
})
