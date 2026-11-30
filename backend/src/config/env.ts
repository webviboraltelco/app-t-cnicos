// archivo: backend/src/config/env.ts
import { z } from 'zod';

/** Trata una variable vacía (ej: `SMARTOLT_API_KEY=`) como si no existiera. */
const opcional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // ===== SmartOLT (opcionales: solo los exige el código que los usa) =====
  SMARTOLT_SUBDOMAIN: opcional(
    z.string().regex(/^[a-z0-9-]+$/i, 'Solo el subdominio: letras, números y guiones (ej: viboral), sin https:// ni .smartolt.com'),
  ),
  SMARTOLT_API_KEY: opcional(z.string().min(20, 'La API key parece incompleta')),

  // ===== Wispro (solo lectura desde nuestro código) =====
  WISPRO_BASE_URL: z.url({ protocol: /^https$/ }).default('https://www.cloud.wispro.co/api/v1'),
  WISPRO_API_TOKEN: opcional(z.string().min(20, 'El token de Wispro parece incompleto')),

  SCORD_BASE_URL: z.url({ protocol: /^https$/ }).default('https://apigestion-viboraltv.scordsoft.net/api/v1'),
  SCORD_API_TOKEN: opcional(z.string().min(20, 'El token de scord parece incompleto')),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variables de entorno inválidas:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
