// archivo: frontend/src/dominio/indicadores.ts
import type { CajaResumen } from '../api/cajas'

export type Indicadores = {
  totalCajas: number
  instaladas: number
  planeadas: number
  puertosVendibles: number
  capacidadFutura: number
  sinUbicacion: number
}

export function tieneUbicacion(caja: Pick<CajaResumen, 'lat' | 'lon'>): boolean {
  return caja.lat !== null && caja.lon !== null
}

export function calcularIndicadores(cajas: readonly CajaResumen[]): Indicadores {
  let instaladas = 0
  let puertosVendibles = 0
  let capacidadFutura = 0
  let sinUbicacion = 0

  for (const caja of cajas) {
    // La regla "solo se vende en cajas INSTALADAS" vive en el backend:
    // aquí solo sumamos lo que él ya calculó, no la repetimos
    puertosVendibles += caja.vendibles

    if (caja.estado === 'INSTALADA') instaladas++
    else capacidadFutura += caja.libres

    if (!tieneUbicacion(caja)) sinUbicacion++
  }

  return {
    totalCajas: cajas.length,
    instaladas,
    planeadas: cajas.length - instaladas,
    puertosVendibles,
    capacidadFutura,
    sinUbicacion,
  }
}