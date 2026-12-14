// archivo: frontend/src/dominio/puertos.test.ts
import { describe, expect, it } from 'vitest'
import type { Puerto } from '../api/cajas'
import { claseEstado, etiquetaEstado, urlComoLlegar, verificacionMasAntigua } from './puertos'

function puerto(cambios: Partial<Puerto> = {}): Puerto {
  return { numero: 1, estado: 'LIBRE', motivo: 'No hay ONU en el puerto', contratos: [], verificadoEn: null, ...cambios }
}

describe('verificacionMasAntigua', () => {
  it('devuelve la fecha más vieja e ignora los null', () => {
    const resultado = verificacionMasAntigua([
      puerto({ verificadoEn: '2026-12-14T16:00:26.598Z' }),
      puerto({ verificadoEn: '2026-12-14T16:00:24.408Z' }),
      puerto({ verificadoEn: null }),
    ])
    expect(resultado).toBe('2026-12-14T16:00:24.408Z')
  })

  it('sin verificaciones devuelve null', () => {
    expect(verificacionMasAntigua([puerto(), puerto()])).toBeNull()
  })
})

describe('claseEstado y etiquetaEstado', () => {
  it('convierte estados de dos palabras', () => {
    expect(claseEstado('POR_CORREGIR')).toBe('estado-puerto--por-corregir')
    expect(etiquetaEstado('SIN_VERIFICAR')).toBe('Sin verificar')
  })
})

describe('urlComoLlegar', () => {
  it('arma la ruta de Google Maps con latitud,longitud', () => {
    expect(urlComoLlegar(6.0754, -75.3247)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=6.0754,-75.3247',
    )
  })
})