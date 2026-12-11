// archivo: backend/src/jobs/config.ts
// Conexión a Redis y nombres de la cola y las tareas. Un solo lugar para todo lo de BullMQ.
import type { ConnectionOptions } from 'bullmq';
import { env } from '../config/env.js';

export const NOMBRE_COLA = 'sincronizacion';

/** Las tareas que sabe hacer el worker. */
export const TAREAS = {
  /** SmartOLT → cajas y luego ONU (en ese orden: las ONU apuntan a las cajas). */
  SINCRONIZAR_RED: 'sincronizar-red',
  /** Wispro + Scordsoft → contratos_estado. */
  VERIFICAR_CONTRATOS: 'verificar-contratos',
} as const;

export type NombreTarea = (typeof TAREAS)[keyof typeof TAREAS];

/** Cada cuánto corre cada tarea (acordado: red cada 10 min, contratos cada hora). */
export const FRECUENCIAS_MS: Record<NombreTarea, number> = {
  [TAREAS.SINCRONIZAR_RED]: 10 * 60_000,
  [TAREAS.VERIFICAR_CONTRATOS]: 60 * 60_000,
};

export function conexionRedis(): ConnectionOptions {
  if (!env.REDIS_PASSWORD) throw new Error('Falta REDIS_PASSWORD en .env');
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    maxRetriesPerRequest: null, // BullMQ lo exige para los workers: reintenta solo si Redis se cae un momento
  };
}