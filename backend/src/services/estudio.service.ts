// archivo: backend/src/services/estudio.service.ts
// Arma lo que devuelven los endpoints del estudio. Las reglas viven en domain/ (una sola fuente).
import type pg from 'pg';
import {
  atencionesGuardadasDeContrato,
  coberturaEstudio,
  filasEstudio,
  potenciaDiariaDeContrato,
} from '../db/estudio.repository.js';
import { ESTADOS_QUE_CUENTAN, cuentaComoRevision, inicioVentana } from '../domain/atenciones.js';
import { armarEstudio } from '../domain/estudio.js';
import { UMBRAL_BUENA_DBM, UMBRAL_MALA_DBM, fechaColombia } from '../domain/potencia.js';

/** Se envían al frontend para que colores y bandas usen EXACTAMENTE los mismos umbrales. */
const UMBRALES = { buenaDbm: UMBRAL_BUENA_DBM, malaDbm: UMBRAL_MALA_DBM };

export interface OpcionesEstudio {
  dias: number;
  minimoRevisiones: number;
  ahora?: Date;
}

function ventana(dias: number, ahora: Date) {
  const hasta = fechaColombia(ahora);
  return { desde: inicioVentana(hasta, dias), hasta, dias };
}

export async function obtenerEstudio(pool: pg.Pool, opciones: OpcionesEstudio) {
  const v = ventana(opciones.dias, opciones.ahora ?? new Date());
  const [filas, cobertura] = await Promise.all([
    filasEstudio(pool, v.desde, v.hasta, ESTADOS_QUE_CUENTAN), // la lista de estados sale del código, no del SQL
    coberturaEstudio(pool, v.desde),
  ]);
  return {
    ventana: v,
    minimoRevisiones: opciones.minimoRevisiones,
    umbrales: UMBRALES,
    cobertura,
    ...armarEstudio(filas, { desde: v.desde, minimoRevisiones: opciones.minimoRevisiones }),
  };
}

export async function obtenerDetalleContrato(pool: pg.Pool, contrato: string, dias: number, ahora: Date = new Date()) {
  const v = ventana(dias, ahora);
  const [potenciaDiaria, atenciones] = await Promise.all([
    potenciaDiariaDeContrato(pool, contrato, v.desde, v.hasta),
    atencionesGuardadasDeContrato(pool, contrato),
  ]);
  return {
    contrato,
    ventana: v,
    umbrales: UMBRALES,
    potenciaDiaria,
    // "cuenta" = es revisión Y su estado está en la lista blanca: así la pantalla marca R1, R2, R3…
    atenciones: atenciones.map((a) => ({ ...a, cuenta: cuentaComoRevision(a) })),
  };
}