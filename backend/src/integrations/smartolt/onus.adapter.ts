// archivo: backend/src/integrations/smartolt/onus.adapter.ts
import { normalizarContrato } from '../../domain/contrato.js';
import type { SmartOltOnu } from './smartolt.schemas.js';

/**
 * SmartOLT entrega las fechas SIN zona horaria ("2026-02-17 14:32:58").
 * Asumimos la hora de Colombia (UTC-5, sin horario de verano).
 * Si la cuenta de SmartOLT estuviera configurada en otra zona, se cambia AQUÍ.
 */
export const ZONA_HORARIA_SMARTOLT = '-05:00';

export type ProblemaCaja = 'SIN_CAJA' | 'CAJA_NO_ENCONTRADA' | 'CAJA_AMBIGUA' | 'PUERTO_INVALIDO';

/** Lo mínimo que necesitamos de una caja para ubicar una ONU en ella. */
export interface CajaParaOnu {
  smartoltId: number;
  nombre: string;
  numeroPuertos: number | null;
  primerPuerto: 0 | 1;
}

/** Cajas agrupadas por nombre normalizado. Una lista con 2+ cajas = nombre repetido. */
export type IndiceCajas = Map<string, CajaParaOnu[]>;

/** La ONU tal como la guardamos en Postgres (tabla `onus`). */
export interface OnuDb {
  smartoltId: string;
  sn: string;
  contrato: string | null;
  odbNombre: string | null;
  cajaSmartoltId: number | null;
  puerto: number | null;
  problemaCaja: ProblemaCaja | null;
  olt: string | null;
  tarjeta: number | null;
  pon: number | null;
  onuNumero: number | null;
  estadoOptico: string | null;
  senalRx: number | null;
  autorizadaEn: Date | null;
}

export type ResultadoOnu = { ok: true; onu: OnuDb } | { ok: false; motivo: string };

/** "  Betania " y "betania" son la misma caja. */
export function normalizarNombreCaja(nombre: string): string {
  return nombre.trim().toLowerCase();
}

export function indexarCajas(cajas: CajaParaOnu[]): IndiceCajas {
  const indice: IndiceCajas = new Map();
  for (const caja of cajas) {
    const clave = normalizarNombreCaja(caja.nombre);
    indice.set(clave, [...(indice.get(clave) ?? []), caja]);
  }
  return indice;
}

/** "3" → 3. Vacío, decimales o letras → null. */
function aEntero(valor: string): number | null {
  if (!/^\d+$/.test(valor.trim())) return null;
  return Number(valor);
}

/** "-20.97" → -20.97. Vacío o basura → null. */
export function aSenal(valor: string): number | null {
  if (valor.trim() === '') return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < -60 || n > 10) return null; // fuera de lo físicamente posible
  return Math.round(n * 100) / 100;
}

/** "2026-02-17 14:32:58" (hora Colombia) → Date. Otro formato → null. */
export function aFechaSmartOlt(valor: string): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(valor.trim());
  if (!m) return null;
  const fecha = new Date(`${m[1]}T${m[2]}${ZONA_HORARIA_SMARTOLT}`);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** Decide en qué caja y puerto está la ONU, o cuál es el problema. */
function ubicarEnCaja(
  o: SmartOltOnu,
  cajas: IndiceCajas,
): Pick<OnuDb, 'cajaSmartoltId' | 'puerto' | 'problemaCaja'> {
  if (o.odb_name === '') return { cajaSmartoltId: null, puerto: null, problemaCaja: 'SIN_CAJA' };

  const candidatas = cajas.get(normalizarNombreCaja(o.odb_name)) ?? [];
  if (candidatas.length === 0) return { cajaSmartoltId: null, puerto: null, problemaCaja: 'CAJA_NO_ENCONTRADA' };
  if (candidatas.length > 1) return { cajaSmartoltId: null, puerto: null, problemaCaja: 'CAJA_AMBIGUA' };

  const caja = candidatas[0]!;
  const puerto = aEntero(o.odb_port);
  if (puerto === null) return { cajaSmartoltId: caja.smartoltId, puerto: null, problemaCaja: 'PUERTO_INVALIDO' };

  // Si conocemos la capacidad, el puerto debe existir en la caja
  if (caja.numeroPuertos !== null) {
    const ultimo = caja.primerPuerto + caja.numeroPuertos - 1;
    if (puerto < caja.primerPuerto || puerto > ultimo) {
      return { cajaSmartoltId: caja.smartoltId, puerto, problemaCaja: 'PUERTO_INVALIDO' };
    }
  }

  return { cajaSmartoltId: caja.smartoltId, puerto, problemaCaja: null };
}

/** Traduce una ONU de SmartOLT al formato de nuestra tabla. Función pura. */
export function aOnuDb(o: SmartOltOnu, cajas: IndiceCajas): ResultadoOnu {
  if (o.unique_external_id === '') return { ok: false, motivo: 'ONU sin unique_external_id' };
  if (o.sn === '') return { ok: false, motivo: `ONU ${o.unique_external_id} sin número de serie` };

  return {
    ok: true,
    onu: {
      smartoltId: o.unique_external_id,
      sn: o.sn,
      contrato: normalizarContrato(o.address), // solo el número: nunca el texto completo
      odbNombre: o.odb_name || null,
      ...ubicarEnCaja(o, cajas),
      olt: o.olt_name || null,
      tarjeta: aEntero(o.board),
      pon: aEntero(o.port),
      onuNumero: aEntero(o.onu),
      estadoOptico: o.status || null,
      senalRx: aSenal(o.signal_1490),
      autorizadaEn: aFechaSmartOlt(o.authorization_date),
    },
  };
}