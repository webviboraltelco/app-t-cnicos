// archivo: frontend/src/dominio/estudio.test.ts
import { describe, expect, it } from 'vitest'
import { calidadDe, diasDeVentana, fechaCorta, formatearDbm, quitarConsecutivo } from './estudio'

const UMBRALES = { buenaDbm: -24, malaDbm: -28 }

describe('calidadDe (umbrales que manda el backend)', () => {
  it('mejor que −24 → buena', () => expect(calidadDe(-20.4, UMBRALES)).toBe('buena'))
  it('−24 exacto → regular', () => expect(calidadDe(-24, UMBRALES)).toBe('regular'))
  it('−28 exacto → mala', () => expect(calidadDe(-28, UMBRALES)).toBe('mala'))
})

describe('fechas', () => {
  it('ventana de 30 días: 30 fechas, de desde a hasta', () => {
    const dias = diasDeVentana('2026-11-18', '2026-12-17')
    expect(dias).toHaveLength(30)
    expect(dias[0]).toBe('2026-11-18')
    expect(dias.at(-1)).toBe('2026-12-17')
  })
  it('fecha corta sin correr el día por la zona horaria', () => {
    expect(fechaCorta('2026-12-01')).toBe('1 dic')
    expect(fechaCorta('2026-12-15', true)).toBe('15 dic 2026')
  })
})

describe('textos', () => {
  it('quita el consecutivo del tipo', () => {
    expect(quitarConsecutivo('N° 69709 - REVISION TV DIGITAL')).toBe('REVISION TV DIGITAL')
  })
  it('dBm con coma decimal; sin dato → —', () => {
    expect(formatearDbm(-22.36)).toBe('-22,36 dBm')
    expect(formatearDbm(null)).toBe('—')
  })
})