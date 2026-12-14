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


export type EstadoPuerto = 'OCUPADO' | 'LIBRE' | 'SUSPENDIDO' | 'RECUPERABLE' | 'POR_CORREGIR' | 'SIN_VERIFICAR'

export type Puerto = {
  numero: number
  estado: EstadoPuerto
  motivo: string // texto del backend que explica el estado ("Cliente activo")
  contratos: string[] // vacío si está libre; más de uno = conflicto (Por corregir)
  verificadoEn: string | null // fecha ISO; null si no hay contrato que verificar
}

/** Respuesta de GET /api/interna/cajas/{id}/puertos */
export type DetalleCaja = {
  caja: CajaResumen
  problemaCaja: string | null
  puertos: Puerto[]
}

export function obtenerPuertosCaja(id: number): Promise<DetalleCaja> {
  // id ya viene validado como número entero (leerId), no puede inyectar nada en la URL
  return pedirApi<DetalleCaja>(`/interna/cajas/${id}/puertos`)
}