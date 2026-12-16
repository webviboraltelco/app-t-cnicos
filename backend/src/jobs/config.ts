// archivo: backend/src/jobs/config.ts
// Conexión a Redis. Las definiciones de tareas viven en definiciones.ts (sin secretos).
import type { ConnectionOptions } from 'bullmq';
import { env } from '../config/env.js';

// Se re-exportan para que los imports existentes desde './config.js' sigan funcionando.
// OJO: no declarar aquí nada con el mismo nombre (TAREAS, FRECUENCIAS_MS…): taparía a definiciones.ts sin avisar.
export * from './definiciones.js';

export function conexionRedis(): ConnectionOptions {
  if (!env.REDIS_PASSWORD) throw new Error('Falta REDIS_PASSWORD en .env');
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    maxRetriesPerRequest: null, // BullMQ lo exige para los workers: reintenta solo si Redis se cae un momento
  };
}