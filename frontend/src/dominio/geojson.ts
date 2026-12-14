// archivo: frontend/src/dominio/geojson.ts
import type { Feature, FeatureCollection, Point } from 'geojson'
import type { CajaResumen, EstadoCaja } from '../api/cajas'
import { tieneUbicacion } from './indicadores'

/** Solo lo que el mapa necesita dibujar: nada más viaja a la capa */
export type PropiedadesCaja = {
  id: number
  nombre: string
  estado: EstadoCaja
  vendibles: number
}

type CajaUbicada = CajaResumen & { lat: number; lon: number }

function estaUbicada(caja: CajaResumen): caja is CajaUbicada {
  return tieneUbicacion(caja)
}

export function cajasAGeoJson(cajas: readonly CajaResumen[]): FeatureCollection<Point, PropiedadesCaja> {
  return {
    type: 'FeatureCollection',
    features: cajas.filter(estaUbicada).map(
      (caja): Feature<Point, PropiedadesCaja> => ({
        type: 'Feature',
        id: caja.id,
        // ¡OJO! GeoJSON es [longitud, latitud]
        geometry: { type: 'Point', coordinates: [caja.lon, caja.lat] },
        properties: {
          id: caja.id,
          nombre: caja.nombre,
          estado: caja.estado,
          vendibles: caja.vendibles,
        },
      }),
    ),
  }
}

/** Esquinas [[oeste, sur], [este, norte]] que encierran todas las cajas */
export type Limites = [[number, number], [number, number]]

export function limitesDeCajas(cajas: readonly CajaResumen[]): Limites | null {
  const ubicadas = cajas.filter(estaUbicada)
  if (ubicadas.length === 0) return null

  let oeste = Infinity
  let sur = Infinity
  let este = -Infinity
  let norte = -Infinity

  for (const caja of ubicadas) {
    oeste = Math.min(oeste, caja.lon)
    este = Math.max(este, caja.lon)
    sur = Math.min(sur, caja.lat)
    norte = Math.max(norte, caja.lat)
  }

  return [
    [oeste, sur],
    [este, norte],
  ]
}