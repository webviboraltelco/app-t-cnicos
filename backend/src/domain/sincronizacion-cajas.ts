// archivo: backend/src/domain/sincronizacion-cajas.ts
import type { CajaDb, EstadoCaja } from '../integrations/smartolt/cajas.adapter.js';

/** Lo que ya teníamos guardado de una caja (lo necesario para comparar). */
export interface CajaAnterior {
  nombre: string;
  estado: EstadoCaja;
  lat: number | null;
  lon: number | null;
  eliminada: boolean;
}

export type TipoCambio = 'CREADA' | 'MOVIDA' | 'RENOMBRADA' | 'INSTALADA' | 'REAPARECIO';

/** Por debajo de esta distancia NO es un traslado: es ruido del GPS o redondeo. */
export const UMBRAL_MOVIDA_METROS = 2;

/** Fusible: si llegan menos de este porcentaje de las cajas vigentes, no se elimina nada. */
export const MINIMO_CAJAS_RECIBIDAS = 0.8;

/** Distancia entre dos puntos GPS en metros (fórmula de haversine). */
export function distanciaMetros(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000; // radio de la Tierra en metros
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function cambioDeUbicacion(antes: CajaAnterior, ahora: CajaDb): boolean {
  const teniaPunto = antes.lat !== null && antes.lon !== null;
  const tienePunto = ahora.lat !== null && ahora.lon !== null;
  if (!teniaPunto && !tienePunto) return false; // sigue sin punto
  if (teniaPunto !== tienePunto) return true;   // ganó o perdió el punto
  return distanciaMetros(antes.lat!, antes.lon!, ahora.lat!, ahora.lon!) > UMBRAL_MOVIDA_METROS;
}

/** Compara lo guardado con lo que llegó de SmartOLT y dice qué cambió. Función pura. */
export function detectarCambios(antes: CajaAnterior | undefined, ahora: CajaDb): TipoCambio[] {
  if (!antes) return ['CREADA'];

  const cambios: TipoCambio[] = [];
  if (antes.eliminada) cambios.push('REAPARECIO');
  if (antes.nombre !== ahora.nombre) cambios.push('RENOMBRADA');
  if (cambioDeUbicacion(antes, ahora)) cambios.push('MOVIDA');
  if (antes.estado === 'PLANEADA' && ahora.estado === 'INSTALADA') cambios.push('INSTALADA');
  return cambios;
}

export type ResultadoFusible = { seguro: true } | { seguro: false; motivo: string };

/**
 * Antes de marcar cajas como eliminadas: ¿la respuesta de SmartOLT es creíble?
 * Si llegan muchas menos de las que tenemos, es más probable un fallo de SmartOLT que un borrado masivo.
 */
/**
 * Antes de marcar como eliminados: ¿la respuesta de SmartOLT es creíble?
 * Si llegan muchos menos de los que tenemos, es más probable un fallo de SmartOLT que un borrado masivo.
 */
export function evaluarFusible(vigentesGuardadas: number, recibidas: number, entidad = 'cajas'): ResultadoFusible {
  if (vigentesGuardadas === 0) return { seguro: true }; // primera sincronización: nada que comparar
  const minimo = Math.ceil(vigentesGuardadas * MINIMO_CAJAS_RECIBIDAS);
  if (recibidas < minimo) {
    return {
      seguro: false,
      motivo: `SmartOLT devolvió ${recibidas} ${entidad} y tenemos ${vigentesGuardadas} vigentes (mínimo aceptable: ${minimo}). Posible fallo de SmartOLT: no se elimina nada.`,
    };
  }
  return { seguro: true };
}