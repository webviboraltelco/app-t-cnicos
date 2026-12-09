// archivo: backend/src/integrations/smartolt/cajas.adapter.ts
import type { SmartOltSplitter } from './smartolt.schemas.js';

/**
 * Rectángulo donde opera la empresa (Oriente antioqueño, con margen).
 * Si la empresa se expande, se amplía AQUÍ y en ningún otro lado.
 */
export const ZONA_COBERTURA = {
  latMin: 5.3,
  latMax: 6.7,
  lonMin: -75.7,
  lonMax: -74.5,
} as const;

export type EstadoCaja = 'PLANEADA' | 'INSTALADA';

/** Problemas que NO impiden guardar la caja, pero la mandan a "Por corregir". */
export type AvisoCaja = 'SIN_UBICACION' | 'UBICACION_FUERA_DE_ZONA' | 'SIN_CAPACIDAD' | 'PRIMER_PUERTO_INVALIDO';

/** La caja tal como la guardamos en Postgres (tabla `cajas`). */
export interface CajaDb {
  smartoltId: number;
  nombre: string;
  numeroPuertos: number | null;
  primerPuerto: 0 | 1;
  zona: string | null;
  lat: number | null;
  lon: number | null;
  nota: string | null;
  estado: EstadoCaja;
}

export type ResultadoCaja =
  | { ok: true; caja: CajaDb; avisos: AvisoCaja[] }
  | { ok: false; motivo: string };

export function coordenadasValidas(lat: number | null, lon: number | null): boolean {
  if (lat === null || lon === null) return false;
  const z = ZONA_COBERTURA;
  return lat >= z.latMin && lat <= z.latMax && lon >= z.lonMin && lon <= z.lonMax;
}

/** La nota manda: si empieza con PLANEADA (sin importar mayúsculas), la caja es PLANEADA. */
export function calcularEstado(nota: string): EstadoCaja {
  return nota.trim().toUpperCase().startsWith('INSTALADA') ? 'INSTALADA' : 'PLANEADA';
}

/** Traduce una caja de SmartOLT al formato de nuestra tabla. Función pura: no consulta nada. */
export function aCajaDb(s: SmartOltSplitter): ResultadoCaja {
  // 1. Sin id confiable no hay llave → no se guarda
  const id = Number(s.id);
  if (s.id === '' || !Number.isInteger(id) || id <= 0) {
    return { ok: false, motivo: `id de SmartOLT inválido: "${s.id}" (caja "${s.name}")` };
  }

  const avisos: AvisoCaja[] = [];

  // 2. Ubicación: si no es válida, se guarda vacía y se avisa
  let lat = s.latitude;
  let lon = s.longitude;
  if (lat === null || lon === null) {
    avisos.push('SIN_UBICACION');
    lat = null;
    lon = null;
  } else if (!coordenadasValidas(lat, lon)) {
    avisos.push('UBICACION_FUERA_DE_ZONA');
    lat = null;
    lon = null;
  }

  // 3. Capacidad
  let numeroPuertos = s.nr_of_ports;
  if (numeroPuertos === null || numeroPuertos <= 0) {
    avisos.push('SIN_CAPACIDAD');
    numeroPuertos = null;
  }

  // 4. Numeración: solo 0 o 1; si no viene, 1
  let primerPuerto: 0 | 1 = 1;
  if (s.first_port_number === 0) primerPuerto = 0;
  else if (s.first_port_number !== null && s.first_port_number !== 1) avisos.push('PRIMER_PUERTO_INVALIDO');

  return {
    ok: true,
    avisos,
    caja: {
      smartoltId: id,
      nombre: s.name,
      numeroPuertos,
      primerPuerto,
      zona: s.zone_name || null,
      lat,
      lon,
      nota: s.note || null,
      estado: calcularEstado(s.note),
    },
  };
}