// archivo: backend/src/jobs/worker.ts
// Proceso aparte de la API: programa las tareas y las ejecuta. Uso: npm run worker
import { Queue, Worker, type Job } from 'bullmq';
import { cerrarPool } from '../db/pool.js';
import { logger } from '../utils/logger.js';
import {
  FRECUENCIAS_MS,
  NOMBRE_COLA,
  TAREAS,
  conexionRedis,
  datosVerificarCajaSchema,
  type NombreTarea,
  type TareaProgramada,
} from './config.js';
import { tareaSincronizarRed, tareaVerificarCaja, tareaVerificarContratos } from './tareas.js';

const conexion = conexionRedis();
const cola = new Queue(NOMBRE_COLA, { connection: conexion });

/** Opciones comunes: 3 intentos con espera creciente, y no acumular trabajos viejos en Redis. */
const opcionesTrabajo = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 60_000 }, // 1 min, 2 min, 4 min…
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 200 },
};

/** Crea (o actualiza) el reloj de cada tarea PROGRAMADA. Las tareas a pedido no tienen reloj. */
async function programar() {
  for (const [tarea, cadaMs] of Object.entries(FRECUENCIAS_MS) as [TareaProgramada, number][]) {
    await cola.upsertJobScheduler(tarea, { every: cadaMs }, { name: tarea, opts: opcionesTrabajo });
    logger.info(`🗓️  ${tarea}: cada ${cadaMs / 60_000} min`);
  }
}

async function procesar(job: Job) {
  switch (job.name as NombreTarea) {
    case TAREAS.SINCRONIZAR_RED:
      return tareaSincronizarRed();
    case TAREAS.VERIFICAR_CONTRATOS:
      return tareaVerificarContratos();
    case TAREAS.VERIFICAR_CAJA:
      // Nunca confiar en lo que llega por la cola: se valida aunque lo haya puesto nuestra propia API
      return tareaVerificarCaja(datosVerificarCajaSchema.parse(job.data));
    default:
      throw new Error(`Tarea desconocida: ${job.name}`);
  }
}

// concurrency 1: una tarea a la vez. Así nunca chocan dos sincronizaciones ni saturamos las APIs.
const worker = new Worker(NOMBRE_COLA, procesar, { connection: conexion, concurrency: 1, lockDuration: 60_000 });

worker.on('active', (job) => logger.info(`▶️  ${job.name} (intento ${job.attemptsMade + 1})`));
worker.on('completed', (job, resultado) => logger.info({ resultado }, `✅ ${job.name} terminó`));
worker.on('failed', (job, err) => logger.error({ err: err.message }, `❌ ${job?.name} falló (intento ${job?.attemptsMade})`));
worker.on('error', (err) => logger.error({ err: err.message }, 'Error del worker (Redis)'));

async function apagar(senal: string) {
  logger.info(`${senal} recibido: termino la tarea en curso y apago...`);
  await worker.close(); // espera a que termine el trabajo activo
  await cola.close();
  await cerrarPool();
  process.exit(0);
}

process.on('SIGINT', () => void apagar('SIGINT'));
process.on('SIGTERM', () => void apagar('SIGTERM'));

await programar();
logger.info('👷 Worker listo, esperando tareas...');