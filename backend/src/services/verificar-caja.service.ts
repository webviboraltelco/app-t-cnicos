// archivo: backend/src/services/verificar-caja.service.ts
// "Verificar ahora": decide si encolar, unirse a una verificación en curso o pedir que espere.
// No sabe nada de HTTP ni de BullMQ: recibe la cola "desde afuera" para poder probarlo.
import {
  ESPERA_ENTRE_VERIFICACIONES_CAJA_MS,
  idTareaVerificarCaja,
  type DatosVerificarCaja,
} from '../jobs/definiciones.js';

/** Cuánto espera la API la respuesta del worker antes de contestar "en proceso". */
export const ESPERA_MAXIMA_RESPUESTA_MS = 20_000;

/** Lo que devuelve el worker al terminar (nunca datos de clientes, solo conteos). */
export interface ResumenVerificacionCaja {
  cajaId: number;
  total: number;
  completos: number;
  conError: number;
}

export interface TareaEnCola {
  estado: string; // 'waiting' | 'active' | 'completed' | 'failed' | …
  terminadaEn: number | null; // milisegundos (Date.now) o null si no ha terminado
}

export type ResultadoEspera =
  | { tipo: 'COMPLETADA'; resultado: unknown }
  | { tipo: 'TIEMPO_AGOTADO' }
  | { tipo: 'FALLIDA'; error: string };

/** Lo mínimo que el servicio necesita de una cola. En producción lo implementa BullMQ (jobs/cola.ts). */
export interface ColaVerificacion {
  obtener(id: string): Promise<TareaEnCola | null>;
  eliminar(id: string): Promise<void>;
  encolar(id: string, datos: DatosVerificarCaja): Promise<void>;
  esperar(id: string, maxMs: number): Promise<ResultadoEspera>;
}

export type ResultadoVerificacionCaja =
  | { estado: 'COMPLETADA'; resumen: ResumenVerificacionCaja }
  | { estado: 'EN_PROCESO' }
  | { estado: 'RECIENTE'; reintentarEnSegundos: number }
  | { estado: 'FALLIDA'; error: string };

/** Estados de BullMQ en los que la tarea todavía no ha terminado. */
const EN_CURSO = new Set(['waiting', 'active', 'delayed', 'prioritized', 'waiting-children']);

export async function solicitarVerificacionCaja(
  cajaId: number,
  cola: ColaVerificacion,
  ahora: number = Date.now(),
): Promise<ResultadoVerificacionCaja> {
  const id = idTareaVerificarCaja(cajaId);
  const existente = await cola.obtener(id);

  // 1. Otro técnico ya la pidió y está en curso: nos unimos, sin duplicar consultas
  if (existente && EN_CURSO.has(existente.estado)) return esperarResultado(cola, id);

  // 2. Terminó hace menos de 60 s: no volvemos a molestar a Wispro
  if (existente?.estado === 'completed' && existente.terminadaEn !== null) {
    const pasaron = ahora - existente.terminadaEn;
    if (pasaron < ESPERA_ENTRE_VERIFICACIONES_CAJA_MS) {
      return {
        estado: 'RECIENTE',
        reintentarEnSegundos: Math.ceil((ESPERA_ENTRE_VERIFICACIONES_CAJA_MS - pasaron) / 1000),
      };
    }
  }

  // 3. Terminó hace rato o falló: se reemplaza (BullMQ no acepta dos tareas con el mismo id)
  if (existente) await cola.eliminar(id);

  // 4. Encolar y esperar
  await cola.encolar(id, { cajaId });
  return esperarResultado(cola, id);
}

async function esperarResultado(cola: ColaVerificacion, id: string): Promise<ResultadoVerificacionCaja> {
  const r = await cola.esperar(id, ESPERA_MAXIMA_RESPUESTA_MS);
  switch (r.tipo) {
    case 'COMPLETADA':
      return { estado: 'COMPLETADA', resumen: r.resultado as ResumenVerificacionCaja };
    case 'TIEMPO_AGOTADO':
      return { estado: 'EN_PROCESO' };
    case 'FALLIDA':
      return { estado: 'FALLIDA', error: r.error };
  }
}