// archivo: backend/src/db/contratos.repository.ts
// Única capa que escribe SQL de la tabla `contratos_estado`.
import type pg from 'pg';
import type { EstadoWispro } from '../domain/clasificacion.js';

/** Estados que Wispro puede "decir" (SIN_RESPUESTA no se guarda: es la ausencia de dato). */
export type EstadoWisproGuardable = Exclude<EstadoWispro, 'SIN_RESPUESTA'>;

export interface VerificacionContrato {
  contrato: string;
  wispro: EstadoWisproGuardable | null; // null = Wispro falló en este intento
  scordsoft: string[] | null;           // null = Scordsoft falló en este intento ([] = respondió: sin internet)
  error: string | null;                 // null = los dos respondieron
}

/** Contratos únicos de las ONU vigentes que SÍ están en una caja (los únicos que verificamos). */
export async function contratosEnCajas(db: pg.Pool | pg.ClientBase, cajaId?: number): Promise<string[]> {
  const { rows } = await db.query<{ contrato: string }>(
    `SELECT DISTINCT contrato
       FROM onus
      WHERE eliminada_en IS NULL
        AND caja_smartolt_id IS NOT NULL
        AND contrato IS NOT NULL
        AND ($1::int IS NULL OR caja_smartolt_id = $1::int)
      ORDER BY contrato`,
    [cajaId ?? null],
  );
  return rows.map((f) => f.contrato);
}

/**
 * Guarda el resultado de UN intento aplicando la opción B:
 * lo que llegó (no nulo) reemplaza; lo que falló (nulo) conserva el último dato bueno.
 */
export async function guardarVerificacion(db: pg.Pool | pg.ClientBase, v: VerificacionContrato, ahora: Date): Promise<void> {
  await db.query(
    `
    INSERT INTO contratos_estado (
      contrato,
      wispro_estado,     wispro_verificado_en,
      scordsoft_estados, scordsoft_verificado_en,
      ultimo_intento_en, ultimo_error
    )
    VALUES (
      $1,
      $2::text,   CASE WHEN $2::text   IS NULL THEN NULL ELSE $5::timestamptz END,
      $3::text[], CASE WHEN $3::text[] IS NULL THEN NULL ELSE $5::timestamptz END,
      $5::timestamptz, $4::text
    )
    ON CONFLICT (contrato) DO UPDATE SET
      wispro_estado           = COALESCE(EXCLUDED.wispro_estado,           contratos_estado.wispro_estado),
      wispro_verificado_en    = COALESCE(EXCLUDED.wispro_verificado_en,    contratos_estado.wispro_verificado_en),
      scordsoft_estados       = COALESCE(EXCLUDED.scordsoft_estados,       contratos_estado.scordsoft_estados),
      scordsoft_verificado_en = COALESCE(EXCLUDED.scordsoft_verificado_en, contratos_estado.scordsoft_verificado_en),
      ultimo_intento_en       = EXCLUDED.ultimo_intento_en,
      ultimo_error            = EXCLUDED.ultimo_error,
      actualizado_en          = now()
    `,
    [v.contrato, v.wispro, v.scordsoft, v.error, ahora],
  );
}