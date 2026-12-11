// archivo: frontend/src/dominio/indicadores.test.ts
import { describe, expect, it } from 'vitest'
import type { CajaResumen } from '../api/cajas'
import { calcularIndicadores } from './indicadores'

function caja(cambios: Partial<CajaResumen> = {}): CajaResumen {
  return {
    id: 1,
    nombre: 'caja-prueba',
    estado: 'PLANEADA',
    zona: 'La Campina',
    lat: 6.079,
    lon: -75.378,
    numeroPuertos: 8,
    libres: 8,
    vendibles: 0,
    ...cambios,
  }
}

describe('calcularIndicadores', () => {
  it('sin cajas, todo en cero', () => {
    expect(calcularIndicadores([])).toEqual({
      totalCajas: 0,
      instaladas: 0,
      planeadas: 0,
      puertosVendibles: 0,
      capacidadFutura: 0,
      sinUbicacion: 0,
    })
  })

  it('suma los vendibles del backend y la capacidad futura de las planeadas', () => {
    const resultado = calcularIndicadores([
      caja({ id: 3, estado: 'INSTALADA', libres: 4, vendibles: 4 }),
      caja({ id: 12 }),
      caja({ id: 13 }),
    ])
    expect(resultado).toEqual({
      totalCajas: 3,
      instaladas: 1,
      planeadas: 2,
      puertosVendibles: 4,
      capacidadFutura: 16,
      sinUbicacion: 0,
    })
  })

  it('cuenta las cajas sin ubicación', () => {
    const resultado = calcularIndicadores([caja({ lat: null, lon: null }), caja()])
    expect(resultado.sinUbicacion).toBe(1)
  })
})