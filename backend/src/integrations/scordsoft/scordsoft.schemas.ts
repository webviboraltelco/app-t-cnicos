import { z } from 'zod';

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

