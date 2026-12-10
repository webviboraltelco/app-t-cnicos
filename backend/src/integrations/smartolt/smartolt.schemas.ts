// archivo: backend/src/integrations/smartolt/smartolt.schemas.ts
import { z } from 'zod';

/**
 * SmartOLT devuelve casi todo como texto, y null o '' cuando no hay valor.
 * Aceptamos también números o campos ausentes, y lo normalizamos todo a texto.
 */
const texto = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined ? '' : String(v).trim()));

const coordenada = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  });

  const entero = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = Number(v);
    return Number.isInteger(n) ? n : null;
  });

// ===== Splitters (ODB) =====
export const splitterSchema = z.object({
  id: texto,
  name: texto,
  latitude: coordenada,
  longitude: coordenada,
  external_id: texto,
  zone_id: texto,
  zone_name: texto,
  nr_of_ports: entero,
  first_port_number: entero,
    note: texto,
});

export const splittersResponseSchema = z.object({
  status: z.literal(true),
  response: z.array(splitterSchema),
});

export type SmartOltSplitter = z.infer<typeof splitterSchema>;

// ===== ONU (detalle) =====
// Pedimos solo estos campos con ?fields=... : así NO traemos el nombre del cliente.
export const ONU_CAMPOS = [
  'unique_external_id',
  'sn',
  'olt_id',
  'olt_name',
  'board',
  'port',
  'onu',
  'zone_id',
  'zone_name',
  'address',
  'odb_name',
  'odb_port',
  'status',
  'signal_1490',
  'authorization_date',

] as const;

export const onuSchema = z.object({
  unique_external_id: texto,
  sn: texto,
  olt_id: texto,
  olt_name: texto,
  board: texto,
  port: texto,
  onu: texto,
  zone_id: texto,
  zone_name: texto,
  address: texto,
  odb_name: texto,
  odb_port: texto,
  status: texto,
  signal_1490: texto,
  authorization_date: texto,
});

export const onusPageResponseSchema = z.object({
  status: z.literal(true),
  page: z.coerce.number(),
  page_size: z.coerce.number(),
  total_items: z.coerce.number().optional(),
  total_pages: z.coerce.number().optional(),
  onus: z.array(onuSchema),
});

export type SmartOltOnu = z.infer<typeof onuSchema>;

// ===== Respuesta de error =====
export const errorResponseSchema = z.object({
  status: z.literal(false),
  error: z.string().optional(),
  error_code: z.string().optional(),
});
