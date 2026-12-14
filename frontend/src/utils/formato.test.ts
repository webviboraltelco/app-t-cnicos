// archivo: frontend/src/utils/formato.test.ts
import { describe, expect, it } from 'vitest'
import { formatearNumero, haceCuanto } from './formato'

const AHORA = new Date('2026-12-14T16:30:00Z')

describe('haceCuanto', () => {
  it('menos de un minuto', () => {
    expect(haceCuanto('2026-12-14T16:29:30Z', AHORA)).toBe('hace un momento')
  })
  it('minutos', () => {
    expect(haceCuanto('2026-12-14T16:25:00Z', AHORA)).toBe('hace 5 minutos')
  })
  it('horas', () => {
    expect(haceCuanto('2026-12-14T14:30:00Z', AHORA)).toBe('hace 2 horas')
  })
  it('un día', () => {
    expect(haceCuanto('2026-12-13T16:30:00Z', AHORA)).toBe('ayer')
  })
})

describe('formatearNumero', () => {
  it('usa punto de miles', () => {
    expect(formatearNumero(2309)).toBe('2.309')
  })
})