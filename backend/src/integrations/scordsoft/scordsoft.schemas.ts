// archivo: backend/src/integrations/scordsoft/scordsoft.schemas.ts
import { z } from 'zod';

// ── Servicios ──────────────────────────────────────────────

export const servicioSchema = z.object({
  idServicio: z.coerce.number().int(),
  NombreServicio: z.string().trim(),
  Estado: z.string().trim().toUpperCase(),
});

export const serviciosResponseSchema = z.object({
  codigo: z.string(),
  mensaje: z.string().nullish(),
  servicios: z.array(servicioSchema).nullish().transform((lista) => lista ?? []),
});

export type ScordsoftServicio = z.infer<typeof servicioSchema>;
export type ScordsoftServiciosResponse = z.infer<typeof serviciosResponseSchema>;

// ── Atenciones ─────────────────────────────────────────────

/** Texto vacío ("") o ausente → null. */
const textoOpcional = z
  .string()
  .nullish()
  .transform((v) => (v && v.trim() ? v.trim() : null));

/**
 * Lista blanca: solo estos campos entran al sistema; z.object descarta el resto
 * (TecnicoAsignado, Servicio, FechaProgramacion…).
 * La observación se guarda COMPLETA (con teléfonos): solo la ven los ADMIN, que ya la ven en Scordsoft.
 * Nunca debe ir al log, y se enmascara (enmascararObservacion) si sale del sistema.
 */
export const atencionSchema = z.object({
  idAtencion: z.coerce.number().int(),
  TipoAtencion: z.string().trim(),
  EstadoAtencion: z.string().trim().toUpperCase(),
  FechaRegistro: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'FechaRegistro debe ser AAAA-MM-DD'),
  Motivo: textoOpcional,
  Observacion: textoOpcional,
});

export const atencionesResponseSchema = z.object({
  codigo: z.string(),
  mensaje: z.string().nullish(),
  atenciones: z.array(atencionSchema).nullish().transform((lista) => lista ?? []),
});

export type ScordsoftAtencion = z.infer<typeof atencionSchema>;