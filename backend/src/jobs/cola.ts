// archivo: backend/src/jobs/cola.ts
// Lado "productor": la API pone tareas a pedido y espera su resultado. Solo el worker las EJECUTA.
import { Queue, QueueEvents } from 'bullmq';
import type { ColaVerificacion } from '../services/verificar-caja.service.js';
import { NOMBRE_COLA, TAREAS, conexionRedis } from './config.js';

let cola: Queue | null = null;
let eventos: QueueEvents | null = null;

/** Se crean la primera vez que se usan (no al arrancar la API). */
function obtenerCola(): Queue {
  // enableOfflineQueue: false → si Redis está caído, falla de inmediato con un error claro
  // en vez de dejar al técnico esperando sin respuesta
  cola ??= new Queue(NOMBRE_COLA, { connection: { ...conexionRedis(), enableOfflineQueue: false } });
  return cola;
}

/** QueueEvents escucha en Redis el aviso de "terminé" que publica el worker. */
function obtenerEventos(): QueueEvents {
  eventos ??= new QueueEvents(NOMBRE_COLA, { connection: conexionRedis() });
  return eventos;
}

export const colaVerificacion: ColaVerificacion = {
  async obtener(id) {
    const job = await obtenerCola().getJob(id);
    if (!job) return null;
    return { estado: await job.getState(), terminadaEn: job.finishedOn ?? null };
  },

  async eliminar(id) {
    await obtenerCola().remove(id);
  },

  async encolar(id, datos) {
    await obtenerCola().add(TAREAS.VERIFICAR_CAJA, datos, {
      jobId: id,
      attempts: 1, // a pedido: si falla, el técnico ve el error y decide si reintentar
      removeOnComplete: { age: 600 }, // se guarda 10 min: así sabemos cuándo fue la última
      removeOnFail: { age: 600 },
    });
  },

  async esperar(id, maxMs) {
    const job = await obtenerCola().getJob(id);
    if (!job) return { tipo: 'FALLIDA', error: 'La tarea ya no está en la cola' };
    try {
      const resultado: unknown = await job.waitUntilFinished(obtenerEventos(), maxMs);
      return { tipo: 'COMPLETADA', resultado };
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : String(err);
      // BullMQ avisa así cuando se acaba el tiempo de espera (la tarea sigue corriendo)
      if (/timed out/i.test(mensaje)) return { tipo: 'TIEMPO_AGOTADO' };
      return { tipo: 'FALLIDA', error: mensaje };
    }
  },
};

/** Para el apagado ordenado de la API. */
export async function cerrarColaApi(): Promise<void> {
  await eventos?.close();
  await cola?.close();
}