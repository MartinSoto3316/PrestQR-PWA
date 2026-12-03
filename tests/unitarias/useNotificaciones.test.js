import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('@/services/api', () => ({ api: vi.fn() }))

import { api } from '@/services/api'
import { limpiarNotificaciones, useNotificaciones } from '@/composables/useNotificaciones'

const { notificaciones, error, cargando, noLeidas, cargar, marcarLeidas, olvidarNuevas } = useNotificaciones()

beforeEach(() => {
  api.mockReset()
  limpiarNotificaciones()
})

it('carga la lista y cuenta las no leídas', async () => {
  api.mockResolvedValue([{ id: 1, leida: false }, { id: 2, leida: true }, { id: 3, leida: false }])
  await cargar()
  expect(noLeidas.value).toBe(2)
  expect(cargando.value).toBe(false)
})

it('si falla, conserva la lista anterior e informa el error', async () => {
  notificaciones.value = [{ id: 1, leida: true }]
  api.mockRejectedValue(new Error('Sin red'))
  await cargar()
  expect(error.value).toBe('Sin red')
  expect(notificaciones.value).toHaveLength(1)
  expect(cargando.value).toBe(false)
})

it('marcarLeidas avisa a la API pero sigue resaltándolas hasta salir', async () => {
  notificaciones.value = [{ id: 1, leida: false }]
  api.mockResolvedValue(null)
  await marcarLeidas()
  expect(api).toHaveBeenCalledWith('/notificaciones/leidas', { method: 'PATCH' })
  expect(noLeidas.value).toBe(1)

  olvidarNuevas()
  expect(noLeidas.value).toBe(0)
})

it('marcarLeidas no llama a la API si no hay nuevas', async () => {
  notificaciones.value = [{ id: 1, leida: true }]
  await marcarLeidas()
  expect(api).not.toHaveBeenCalled()
})

it('limpiarNotificaciones vacía la lista para el siguiente usuario', () => {
  notificaciones.value = [{ id: 1, leida: false }]
  limpiarNotificaciones()
  expect(notificaciones.value).toEqual([])
})
