// archivo: backend/src/jobs/definiciones.ts
// Nombres, frecuencias y datos de las tareas. SIN secretos ni conexiones:
// se puede importar desde las pruebas y desde la API sin necesitar el .env.
import { z } from 'zod';

/** Cola del mapa: tareas cortas y frecuentes. */
export const NOMBRE_COLA = 'sincronizacion';
/** Cola del estudio: tareas largas (el barrido dura ~30 min). Aparte, para no bloquear el mapa. */
export const NOMBRE_COLA_ESTUDIO = 'estudio';

/** Las tareas que sabe hacer el worker. */
export const TAREAS = {
  /** SmartOLT → cajas y luego ONU (en ese orden: las ONU apuntan a las cajas). */
  SINCRONIZAR_RED: 'sincronizar-red',
  /** Wispro + Scordsoft → contratos_estado de todas las cajas. */
  VERIFICAR_CONTRATOS: 'verificar-contratos',
  /** Wispro + Scordsoft → solo los contratos de UNA caja. A pedido ("Verificar ahora"), nunca programada. */
  VERIFICAR_CAJA: 'verificar-caja',
  /** Scordsoft → atenciones de todos los contratos de SmartOLT. Cola "estudio", a hora fija. */
  BARRER_ATENCIONES: 'barrer-atenciones',
} as const;

export type NombreTarea = (typeof TAREAS)[keyof typeof TAREAS];

/** Las que corren cada N minutos. VERIFICAR_CAJA (a pedido) y BARRER_ATENCIONES (hora fija) NO están aquí. */
export type TareaProgramada = typeof TAREAS.SINCRONIZAR_RED | typeof TAREAS.VERIFICAR_CONTRATOS;

/** Cada cuánto corre cada tarea programada (acordado: red cada 10 min, contratos cada 15 min). */
export const FRECUENCIAS_MS: Record<TareaProgramada, number> = {
  [TAREAS.SINCRONIZAR_RED]: 10 * 60_000,
  [TAREAS.VERIFICAR_CONTRATOS]: 15 * 60_000,
};

/**
 * Barrido de atenciones: todos los días a las 8 p. m. HORA COLOMBIA.
 * Cron "0 20 * * *" = minuto 0, hora 20, cualquier día. Sin tz serían las 8 p. m. UTC (3 p. m. aquí).
 */
export const HORARIO_BARRIDO_ATENCIONES = { pattern: '0 20 * * *', tz: 'America/Bogota' } as const;

/** Pausa entre contratos del barrido, para no saturar Scordsoft. */
export const PAUSA_BARRIDO_ATENCIONES_MS = 1_000;

/** "Verificar ahora": como máximo una verificación por caja cada 60 s. */
export const ESPERA_ENTRE_VERIFICACIONES_CAJA_MS = 60_000;

/** Lo que lleva una tarea verificar-caja. Se valida al encolar (API) y otra vez al ejecutar (worker). */
export const datosVerificarCajaSchema = z.strictObject({
  cajaId: z.number().int().positive(),
});
export type DatosVerificarCaja = z.infer<typeof datosVerificarCajaSchema>;

/**
 * Un id FIJO por caja: BullMQ no acepta dos tareas con el mismo id al tiempo,
 * así que 5 técnicos presionando el botón generan UNA sola verificación.
 */
export function idTareaVerificarCaja(cajaId: number): string {
  return `${TAREAS.VERIFICAR_CAJA}-${cajaId}`; // sin ":" porque BullMQ no lo permite en ids propios
}