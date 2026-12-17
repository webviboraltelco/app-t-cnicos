// archivo: backend/src/jobs/worker.ts
// Proceso aparte de la API: programa las tareas y las ejecuta. Uso: npm run worker
// Dos colas en el mismo proceso: "sincronizacion" (mapa, tareas cortas) y "estudio" (barrido largo).
import { Queue, Worker, type Job } from 'bullmq';
import { cerrarPool } from '../db/pool.js';
import { logger } from '../utils/logger.js';
import {
  FRECUENCIAS_MS,
  HORARIO_BARRIDO_ATENCIONES,
  NOMBRE_COLA,
  NOMBRE_COLA_ESTUDIO,
  TAREAS,
  conexionRedis,
  datosVerificarCajaSchema,
  type NombreTarea,
  type TareaProgramada,
} from './config.js';
import { tareaBarrerAtenciones, tareaSincronizarRed, tareaVerificarCaja, tareaVerificarContratos } from './tareas.js';

const conexion = conexionRedis();
const cola = new Queue(NOMBRE_COLA, { connection: conexion });
const colaEstudio = new Queue(NOMBRE_COLA_ESTUDIO, { connection: conexion });

/** Mapa: 3 intentos con espera creciente, y no acumular trabajos viejos en Redis. */
const opcionesTrabajo = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 60_000 }, // 1 min, 2 min, 4 min…
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 200 },
};

/** Barrido: 1 solo intento. Repetir 30 min de consultas no tiene sentido; mañana vuelve a correr. */
const opcionesBarrido = {
  attempts: 1,
  removeOnComplete: { count: 30 }, // ~un mes de historial de ejecuciones
  removeOnFail: { count: 30 },
};

/** Crea (o actualiza) el reloj de cada tarea programada. Las tareas a pedido no tienen reloj. */
async function programar() {
  for (const [tarea, cadaMs] of Object.entries(FRECUENCIAS_MS) as [TareaProgramada, number][]) {
    await cola.upsertJobScheduler(tarea, { every: cadaMs }, { name: tarea, opts: opcionesTrabajo });
    logger.info(`🗓️  ${tarea}: cada ${cadaMs / 60_000} min`);
  }

  // Hora fija (cron). A diferencia de "every", NO corre al arrancar: espera a las 8 p. m.
  await colaEstudio.upsertJobScheduler(TAREAS.BARRER_ATENCIONES, HORARIO_BARRIDO_ATENCIONES, {
    name: TAREAS.BARRER_ATENCIONES,
    opts: opcionesBarrido,
  });
  logger.info(
    `🗓️  ${TAREAS.BARRER_ATENCIONES}: "${HORARIO_BARRIDO_ATENCIONES.pattern}" (${HORARIO_BARRIDO_ATENCIONES.tz})`,
  );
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
      throw new Error(`Tarea desconocida en "${NOMBRE_COLA}": ${job.name}`);
  }
}

async function procesarEstudio(job: Job) {
  switch (job.name as NombreTarea) {
    case TAREAS.BARRER_ATENCIONES:
      return tareaBarrerAtenciones();
    default:
      throw new Error(`Tarea desconocida en "${NOMBRE_COLA_ESTUDIO}": ${job.name}`);
  }
}

/** Los mismos mensajes de log para los dos workers. */
function registrarEventos(w: Worker) {
  w.on('active', (job) => logger.info(`▶️  ${job.name} (intento ${job.attemptsMade + 1})`));
  w.on('completed', (job, resultado) => logger.info({ resultado }, `✅ ${job.name} terminó`));
  w.on('failed', (job, err) => logger.error({ err: err.message }, `❌ ${job?.name} falló (intento ${job?.attemptsMade})`));
  w.on('error', (err) => logger.error({ err: err.message }, 'Error del worker (Redis)'));
}

// concurrency 1 en cada cola: una tarea a la vez POR COLA. El barrido no bloquea al mapa.
const worker = new Worker(NOMBRE_COLA, procesar, { connection: conexion, concurrency: 1, lockDuration: 60_000 });
const workerEstudio = new Worker(NOMBRE_COLA_ESTUDIO, procesarEstudio, {
  connection: conexion,
  concurrency: 1,
  lockDuration: 60_000, // BullMQ renueva el candado solo mientras la tarea sigue viva, aunque dure 30 min
});
registrarEventos(worker);
registrarEventos(workerEstudio);

async function apagar(senal: string) {
  logger.info(`${senal} recibido: termino las tareas en curso y apago...`);
  await Promise.all([worker.close(), workerEstudio.close()]); // espera a que terminen los trabajos activos
  await Promise.all([cola.close(), colaEstudio.close()]);
  await cerrarPool();
  process.exit(0);
}

process.on('SIGINT', () => void apagar('SIGINT'));
process.on('SIGTERM', () => void apagar('SIGTERM'));

await programar();
logger.info('👷 Worker listo, esperando tareas...');