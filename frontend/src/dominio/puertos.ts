// archivo: frontend/src/dominio/puertos.ts
import type { EstadoPuerto, Puerto } from '../api/cajas'

const ETIQUETAS: Record<EstadoPuerto, string> = {
  OCUPADO: 'Ocupado',
  LIBRE: 'Libre',
  SUSPENDIDO: 'Suspendido',
  RECUPERABLE: 'Recuperable',
  POR_CORREGIR: 'Por corregir',
  SIN_VERIFICAR: 'Sin verificar',
}

/** Orden en que se muestran los estados en la leyenda */
export const ESTADOS_EN_LEYENDA: readonly EstadoPuerto[] = [
  'OCUPADO',
  'LIBRE',
  'SUSPENDIDO',
  'RECUPERABLE',
  'POR_CORREGIR',
  'SIN_VERIFICAR',
]

export function etiquetaEstado(estado: EstadoPuerto): string {
  // Si el backend algún día agrega un estado nuevo, mostramos el texto crudo en vez de romper
  return ETIQUETAS[estado] ?? estado
}

/** 'POR_CORREGIR' → 'estado-puerto--por-corregir' (clase CSS con su color) */
export function claseEstado(estado: EstadoPuerto): string {
  return `estado-puerto--${estado.toLowerCase().replaceAll('_', '-')}`
}

/**
 * La verificación MÁS ANTIGUA de la caja: la ficha es tan confiable como su dato más viejo.
 * null si ningún puerto tiene contrato que verificar.
 */
export function verificacionMasAntigua(puertos: readonly Puerto[]): string | null {
  let masAntigua: string | null = null
  for (const puerto of puertos) {
    if (puerto.verificadoEn === null) continue
    if (masAntigua === null || Date.parse(puerto.verificadoEn) < Date.parse(masAntigua)) {
      masAntigua = puerto.verificadoEn
    }
  }
  return masAntigua
}

/** Enlace de Google Maps con la ruta desde donde esté el técnico hasta la caja */
export function urlComoLlegar(lat: number, lon: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`
}