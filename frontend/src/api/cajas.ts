// archivo: frontend/src/api/cajas.ts
import { pedirApi } from './cliente'

export type EstadoCaja = 'PLANEADA' | 'INSTALADA'

/** Una caja tal como la devuelve GET /api/interna/cajas */
export type CajaResumen = {
  id: number
  nombre: string
  estado: EstadoCaja
  zona: string | null
  lat: number | null // null = sin ubicación en SmartOLT (va a "Por corregir")
  lon: number | null
  numeroPuertos: number | null
  libres: number
  vendibles: number
}

export type ListaCajas = {
  total: number
  cajas: CajaResumen[]
}

export function obtenerCajas(): Promise<ListaCajas> {
  return pedirApi<ListaCajas>('/interna/cajas')
}