// archivo: frontend/src/dominio/geojson.test.ts
import { describe, expect, it } from 'vitest'
import type { CajaResumen } from '../api/cajas'
import { cajasAGeoJson, limitesDeCajas } from './geojson'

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

describe('cajasAGeoJson', () => {
  it('pone las coordenadas en orden [longitud, latitud]', () => {
    const geo = cajasAGeoJson([caja({ lat: 6.0791256, lon: -75.378683 })])
    expect(geo.features[0].geometry.coordinates).toEqual([-75.378683, 6.0791256])
  })

  it('deja por fuera las cajas sin ubicación', () => {
    const geo = cajasAGeoJson([caja({ id: 1 }), caja({ id: 7, lat: null, lon: null })])
    expect(geo.features.map((f) => f.properties.id)).toEqual([1])
  })

  it('solo copia las propiedades que el mapa necesita', () => {
    const geo = cajasAGeoJson([caja({ id: 3, estado: 'INSTALADA', vendibles: 4 })])
    expect(geo.features[0].properties).toEqual({ id: 3, nombre: 'caja-prueba', estado: 'INSTALADA', vendibles: 4 })
  })
})

describe('limitesDeCajas', () => {
  it('sin cajas ubicadas devuelve null', () => {
    expect(limitesDeCajas([caja({ lat: null, lon: null })])).toBeNull()
  })

  it('encierra todas las cajas', () => {
    const limites = limitesDeCajas([caja({ lat: 6.07, lon: -75.38 }), caja({ lat: 6.08, lon: -75.37 })])
    expect(limites).toEqual([
      [-75.38, 6.07],
      [-75.37, 6.08],
    ])
  })
})