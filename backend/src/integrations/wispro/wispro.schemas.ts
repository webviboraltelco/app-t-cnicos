// archivo: backend/src/integrations/wispro/wispro.schemas.ts
import { z } from 'zod';

/** Texto tolerante: acepta string, número o vacío y lo deja como string limpio (o null). */
const texto = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim()));

/**
 * Wispro manda las coordenadas como texto ("6.0851").
 * Convertimos a número; "", "0" o valores fuera de rango quedan en null.
 */
const coordenada = (limite: number) =>
  z
    .union([z.string(), z.number()])
    .nullish()
    .transform((v) => {
      if (v === null || v === undefined) return null;
      const n = Number(String(v).trim().replace(',', '.'));
      if (!Number.isFinite(n) || n === 0 || Math.abs(n) > limite) return null;
      return n;
    });

/** Estados posibles de un contrato en Wispro. */
export const ESTADOS_CONTRATO = ['enabled', 'alerted', 'disabled', 'degraded'] as const;

/**
 * Contrato de Wispro.
 *
 * ⚠️ SEGURIDAD: Wispro devuelve campos sensibles (pppoe_password, wifi_password, ip...).
 * Usamos z.object (NO looseObject): Zod ELIMINA todo campo que no esté listado aquí,
 * así esos secretos nunca llegan a nuestra memoria, logs ni base de datos.
 * Es una lista blanca: solo entra lo que necesitamos.
 */
export const contratoSchema = z.object({
  id: z.string(),
  public_id: z.coerce.number().int(), // consecutivo INTERNO de Wispro (no es el número de contrato)
  client_id: texto,
  state: z.string(),
  latitude: coordenada(90),
  longitude: coordenada(180),
  nap_id: texto,
  nap_name: texto,
  olt_id: texto,
  ont_serial_number: texto, // sirve para cruzar con el SN de la ONU en SmartOLT
  updated_at: texto,
});

const paginacionSchema = z.object({
  total_records: z.coerce.number().int(),
  total_pages: z.coerce.number().int(),
  per_page: z.coerce.number().int(),
  current_page: z.coerce.number().int(),
});

/** Sobre de las respuestas de listas: { status: 200, meta: { pagination }, data: [...] } */
export const paginaSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    status: z.literal(200),
    meta: z.object({ pagination: paginacionSchema.optional() }),
    data: z.array(item),
  });

/** Error: Wispro responde HTTP 200 pero con status distinto de 200 en el cuerpo. */
export const errorResponseSchema = z.object({
  status: z.number().refine((s) => s !== 200),
  message: z.string().optional(),
});

export type WisproContrato = z.infer<typeof contratoSchema>;


// ── Nodos y coberturas (GET /nodes, GET /coverages) ──────────────────────

/** Número tolerante: "12", 12 o vacío → number | null. */
const numero = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === '') return null;
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  });

/**
 * Nodo de Wispro. Lista blanca: NO incluye `description`,
 * que es texto libre y puede traer IPs o claves de los equipos.
 */
export const nodoSchema = z.object({
  id: z.string(),
  public_id: texto,
  name: texto,
  kind: texto, // "wireless" (radioenlace) o "fiberbox"
  capacity: numero,
  contracts_count: numero,
  latitude: coordenada(90),
  longitude: coordenada(180),
});
export type WisproNodo = z.infer<typeof nodoSchema>;

/** Cobertura (sector/AP) de un nodo. Sin geometría: Wispro no la tiene. */
export const coberturaSchema = z.object({
  id: z.string(),
  // La documentación dice Integer, pero el id del nodo es un UUID: se verifica con datos reales
  node_id: texto,
  name: texto,
  ssid: texto,
  amplitude: numero,
  capacity: numero,
  contracts_count: numero,
});
export type WisproCobertura = z.infer<typeof coberturaSchema>;

export const contratoDiagnosticoSchema = z.object({
  state: texto,
  client_id: texto, // UUID del cliente: solo para cruzar con su zona
  ont_serial_number: texto, // serial de la ONU: no es un dato personal
  nap_name: texto,
  server_configuration_id: texto, // UUID del MikroTik/BMU: no es un dato personal
  node_name: texto,
  latitude: coordenada(90),
  longitude: coordenada(180),
});
export type WisproContratoDiagnostico = z.infer<typeof contratoDiagnosticoSchema>;

/** Diagnóstico de clientes: SOLO id y zona. Nada de nombre, cédula, contacto, contraseña ni dirección. */
export const clienteDiagnosticoSchema = z.object({
  id: z.string(),
  zone_name: texto,
  custom_id: texto, // el número de contrato de Viboral (el mismo de SmartOLT y Scordsoft)
});