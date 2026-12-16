// archivo: backend/src/db/potencias.repository.ts
// Suma las lecturas de una sincronización a la fila del día de cada contrato.
import type pg from 'pg';
import type { FilaPotencia } from '../domain/potencia.js';

export async function sumarLecturasDelDia(
  db: pg.Pool | pg.ClientBase,
  fecha: string,
  filas: readonly FilaPotencia[],
): Promise<number> {
  if (filas.length === 0) return 0;

  // unnest: TODAS las filas en UNA instrucción (como en sincronizar ONU)
  const resultado = await db.query(
    `INSERT INTO potencias_diarias AS p
       (contrato, fecha, minima_dbm, maxima_dbm, suma_dbm, con_potencia,
        buenas, regulares, malas, los, sin_energia, offline, sin_dato)
     SELECT f.contrato, $1::date, f.minima, f.maxima, f.suma, f.con_potencia,
            f.buenas, f.regulares, f.malas, f.los, f.sin_energia, f.offline, f.sin_dato
     FROM unnest($2::text[], $3::numeric[], $4::numeric[], $5::numeric[], $6::int[],
                 $7::int[], $8::int[], $9::int[], $10::int[], $11::int[], $12::int[], $13::int[])
       AS f(contrato, minima, maxima, suma, con_potencia,
            buenas, regulares, malas, los, sin_energia, offline, sin_dato)
     ON CONFLICT (contrato, fecha) DO UPDATE SET
       -- LEAST y GREATEST ignoran los NULL: una sincronización sin potencia no borra la mínima del día
       minima_dbm     = LEAST(p.minima_dbm, EXCLUDED.minima_dbm),
       maxima_dbm     = GREATEST(p.maxima_dbm, EXCLUDED.maxima_dbm),
       suma_dbm       = p.suma_dbm + EXCLUDED.suma_dbm,
       con_potencia   = p.con_potencia + EXCLUDED.con_potencia,
       buenas         = p.buenas + EXCLUDED.buenas,
       regulares      = p.regulares + EXCLUDED.regulares,
       malas          = p.malas + EXCLUDED.malas,
       los            = p.los + EXCLUDED.los,
       sin_energia    = p.sin_energia + EXCLUDED.sin_energia,
       offline        = p.offline + EXCLUDED.offline,
       sin_dato       = p.sin_dato + EXCLUDED.sin_dato,
       actualizado_en = now()`,
    [
      fecha,
      filas.map((f) => f.contrato),
      filas.map((f) => f.minima),
      filas.map((f) => f.maxima),
      filas.map((f) => f.suma),
      filas.map((f) => f.conPotencia),
      filas.map((f) => f.buenas),
      filas.map((f) => f.regulares),
      filas.map((f) => f.malas),
      filas.map((f) => f.los),
      filas.map((f) => f.sinEnergia),
      filas.map((f) => f.offline),
      filas.map((f) => f.sinDato),
    ],
  );
  return resultado.rowCount ?? 0;
}