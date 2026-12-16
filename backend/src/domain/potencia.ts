// archivo: backend/src/domain/potencia.ts
// Clasificar lecturas de potencia de SmartOLT y resumirlas por contrato.
// Funciones puras: sin base de datos ni red, se prueban solas.

/** Umbrales del equipo técnico (ONU Rx, 1490 nm). */
export const UMBRAL_BUENA_DBM = -24; // mejor que −24 → BUENA
export const UMBRAL_MALA_DBM = -28; // −28 o peor → MALA

export type CalidadPotencia = 'BUENA' | 'REGULAR' | 'MALA';
export type EstadoLectura = CalidadPotencia | 'LOS' | 'SIN_ENERGIA' | 'OFFLINE' | 'SIN_DATO';

export function clasificarPotencia(dbm: number): CalidadPotencia {
  if (dbm > UMBRAL_BUENA_DBM) return 'BUENA';
  if (dbm > UMBRAL_MALA_DBM) return 'REGULAR';
  return 'MALA';
}

/**
 * Una lectura de una ONU. La potencia SOLO cuenta si está Online:
 * en LOS o Power fail, SmartOLT puede traer la última potencia vieja y no debe mezclarse.
 */
export function clasificarLectura(estadoOptico: string | null, senalRx: number | null): EstadoLectura {
  const estado = (estadoOptico ?? '').trim().toLowerCase();
  if (estado === 'online') return senalRx === null ? 'SIN_DATO' : clasificarPotencia(senalRx);
  if (estado === 'los') return 'LOS';
  if (estado === 'power fail') return 'SIN_ENERGIA';
  if (estado === 'offline') return 'OFFLINE';
  return 'SIN_DATO';
}

export interface Lectura {
  contrato: string | null;
  estadoOptico: string | null;
  senalRx: number | null;
}

/** Una fila del historial: lo que aportan las lecturas de UNA sincronización para un contrato. */
export interface FilaPotencia {
  contrato: string;
  minima: number | null;
  maxima: number | null;
  suma: number; // suma de las potencias válidas (para el promedio)
  conPotencia: number; // cuántas lecturas Online con potencia
  buenas: number;
  regulares: number;
  malas: number;
  los: number;
  sinEnergia: number;
  offline: number;
  sinDato: number;
}

function filaVacia(contrato: string): FilaPotencia {
  return {
    contrato, minima: null, maxima: null, suma: 0, conPotencia: 0,
    buenas: 0, regulares: 0, malas: 0, los: 0, sinEnergia: 0, offline: 0, sinDato: 0,
  };
}

/**
 * Agrupa por contrato ANTES de guardar: si dos ONU tienen el mismo contrato (un caso "Por corregir"),
 * Postgres no acepta dos actualizaciones de la misma fila en una sola instrucción.
 * Las ONU sin contrato válido no entran al historial (no hay a quién atribuirlas).
 */
export function resumirLecturas(lecturas: readonly Lectura[]): FilaPotencia[] {
  const porContrato = new Map<string, FilaPotencia>();

  for (const lectura of lecturas) {
    if (!lectura.contrato) continue;
    const fila = porContrato.get(lectura.contrato) ?? filaVacia(lectura.contrato);
    const estado = clasificarLectura(lectura.estadoOptico, lectura.senalRx);

    if (estado === 'BUENA' || estado === 'REGULAR' || estado === 'MALA') {
      const dbm = lectura.senalRx as number; // si es BUENA/REGULAR/MALA, hay potencia
      fila.minima = fila.minima === null ? dbm : Math.min(fila.minima, dbm);
      fila.maxima = fila.maxima === null ? dbm : Math.max(fila.maxima, dbm);
      fila.suma += dbm;
      fila.conPotencia++;
    }

    if (estado === 'BUENA') fila.buenas++;
    else if (estado === 'REGULAR') fila.regulares++;
    else if (estado === 'MALA') fila.malas++;
    else if (estado === 'LOS') fila.los++;
    else if (estado === 'SIN_ENERGIA') fila.sinEnergia++;
    else if (estado === 'OFFLINE') fila.offline++;
    else fila.sinDato++;

    porContrato.set(lectura.contrato, fila);
  }

  return [...porContrato.values()];
}

/** El día en hora Colombia ('2026-12-16'): las 10 p. m. del 16 en Colombia son el 17 en UTC. */
export function fechaColombia(momento: Date): string {
  return momento.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }); // en-CA da AAAA-MM-DD
}
