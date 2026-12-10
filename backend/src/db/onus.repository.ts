// archivo: backend/src/db/onus.repository.ts
// Única capa que escribe SQL de la tabla `onus`.
import type pg from 'pg';
import type { CajaParaOnu, OnuDb } from '../integrations/smartolt/onus.adapter.js';

/** De a cuántas ONU se guardan por consulta. */
const TAMANO_LOTE = 500;

/** Cajas vigentes, con lo necesario para ubicar las ONU. */
export async function leerCajasParaOnu(db: pg.ClientBase): Promise<CajaParaOnu[]> {
  const { rows } = await db.query<{ smartolt_id: number; nombre: string; numero_puertos: number | null; primer_puerto: 0 | 1 }>(
    `SELECT smartolt_id, nombre, numero_puertos, primer_puerto
       FROM cajas
      WHERE eliminada_en IS NULL`,
  );
  return rows.map((f) => ({
    smartoltId: f.smartolt_id,
    nombre: f.nombre,
    numeroPuertos: f.numero_puertos,
    primerPuerto: f.primer_puerto,
  }));
}

export async function contarOnusVigentes(db: pg.ClientBase): Promise<number> {
  const { rows } = await db.query<{ total: string }>('SELECT count(*) AS total FROM onus WHERE eliminada_en IS NULL');
  return Number(rows[0]!.total);
}

/**
 * Inserta o actualiza muchas ONU en UNA consulta por lote.
 * Truco: cada columna viaja como un arreglo y `unnest` los convierte en filas.
 */
export async function guardarOnus(db: pg.ClientBase, onus: OnuDb[], ahora: Date): Promise<void> {
  for (let i = 0; i < onus.length; i += TAMANO_LOTE) {
    const lote = onus.slice(i, i + TAMANO_LOTE);
    const col = <K extends keyof OnuDb>(campo: K) => lote.map((o) => o[campo]);

    await db.query(
      `
      INSERT INTO onus (
        smartolt_id, sn, contrato, odb_nombre, caja_smartolt_id, puerto, problema_caja,
        olt, tarjeta, pon, onu_numero, estado_optico, senal_rx, autorizada_en,
        eliminada_en, sincronizado_en
      )
      SELECT t.*, NULL::timestamptz, $15::timestamptz
        FROM unnest(
          $1::text[], $2::text[], $3::text[], $4::text[], $5::int[], $6::int2[], $7::text[],
          $8::text[], $9::int2[], $10::int2[], $11::int2[], $12::text[], $13::numeric[], $14::timestamptz[]
        ) AS t
      ON CONFLICT (smartolt_id) DO UPDATE SET
        sn               = EXCLUDED.sn,
        contrato         = EXCLUDED.contrato,
        odb_nombre       = EXCLUDED.odb_nombre,
        caja_smartolt_id = EXCLUDED.caja_smartolt_id,
        puerto           = EXCLUDED.puerto,
        problema_caja    = EXCLUDED.problema_caja,
        olt              = EXCLUDED.olt,
        tarjeta          = EXCLUDED.tarjeta,
        pon              = EXCLUDED.pon,
        onu_numero       = EXCLUDED.onu_numero,
        estado_optico    = EXCLUDED.estado_optico,
        senal_rx         = EXCLUDED.senal_rx,
        autorizada_en    = EXCLUDED.autorizada_en,
        eliminada_en     = NULL,
        sincronizado_en  = EXCLUDED.sincronizado_en,
        actualizado_en   = now()
      `,
      [
        col('smartoltId'), col('sn'), col('contrato'), col('odbNombre'), col('cajaSmartoltId'), col('puerto'),
        col('problemaCaja'), col('olt'), col('tarjeta'), col('pon'), col('onuNumero'), col('estadoOptico'),
        col('senalRx'), col('autorizadaEn'),
        ahora,
      ],
    );
  }
}

/** Borrado lógico de las ONU vigentes que NO llegaron en esta sincronización. Devuelve cuántas. */
export async function marcarOnusEliminadas(db: pg.ClientBase, idsRecibidos: string[], ahora: Date): Promise<number> {
  const { rowCount } = await db.query(
    `UPDATE onus
        SET eliminada_en = $2, actualizado_en = now()
      WHERE eliminada_en IS NULL
        AND NOT (smartolt_id = ANY($1::text[]))`,
    [idsRecibidos, ahora],
  );
  return rowCount ?? 0;
}