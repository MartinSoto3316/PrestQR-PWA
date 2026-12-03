import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useToast } from '@/composables/useToast'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
})

it('muestra el aviso y lo quita a los 2.5 s', () => {
  const { toast, mostrarToast } = useToast()
  mostrarToast('Listo')
  expect(toast.value).toEqual({ texto: 'Listo', esError: false })

  vi.advanceTimersByTime(2499)
  expect(toast.value).not.toBeNull()
  vi.advanceTimersByTime(1)
  expect(toast.value).toBeNull()
})

it('un aviso nuevo reemplaza al anterior y reinicia el tiempo', () => {
  const { toast, mostrarToast } = useToast()
  mostrarToast('Primero')
  vi.advanceTimersByTime(2000)
  mostrarToast('Segundo', true)
  vi.advanceTimersByTime(2000)
  expect(toast.value).toEqual({ texto: 'Segundo', esError: true })
})

it('el estado es compartido entre componentes', () => {
  useToast().mostrarToast('Hola')
  expect(useToast().toast.value.texto).toBe('Hola')
})
