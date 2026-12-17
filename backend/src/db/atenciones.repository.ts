// archivo: backend/src/db/atenciones.repository.ts
import type pg from 'pg';

export interface FilaAtencion {
  idAtencion: number;
  tipo: string;
  esRevision: boolean;
  estado: string;
  fechaRegistro: string; // 'AAAA-MM-DD'
  motivo: string | null;
  observacion: string | null;
}

/** Guarda (o actualiza) las atenciones de UN contrato en una sola instrucción. Devuelve cuántas guardó. */
export async function guardarAtenciones(
  db: pg.Pool | pg.ClientBase,
  contrato: string,
  atenciones: readonly FilaAtencion[],
): Promise<number> {
  // Sin repetidos: Postgres no acepta actualizar la misma fila dos veces en una instrucción
  const unicas = [...new Map(atenciones.map((a) => [a.idAtencion, a])).values()];
  if (unicas.length === 0) return 0;

  const resultado = await db.query(
    `INSERT INTO atenciones AS a
       (id_atencion, contrato, tipo, es_revision, estado, fecha_registro, motivo, observacion)
     SELECT f.id, $1, f.tipo, f.es_revision, f.estado, f.fecha, f.motivo, f.observacion
     FROM unnest($2::bigint[], $3::text[], $4::boolean[], $5::text[], $6::date[], $7::text[], $8::text[])
       AS f(id, tipo, es_revision, estado, fecha, motivo, observacion)
     ON CONFLICT (id_atencion) DO UPDATE SET
       contrato         = EXCLUDED.contrato,
       tipo             = EXCLUDED.tipo,
       es_revision      = EXCLUDED.es_revision,
       estado           = EXCLUDED.estado,   -- el estado cambia: REGISTRADA → ASIGNADA → EJECUTADA
       fecha_registro   = EXCLUDED.fecha_registro,
       motivo           = EXCLUDED.motivo,
       observacion      = EXCLUDED.observacion,
       visto_ultima_vez = now()`,
    [
      contrato,
      unicas.map((a) => a.idAtencion),
      unicas.map((a) => a.tipo),
      unicas.map((a) => a.esRevision),
      unicas.map((a) => a.estado),
      unicas.map((a) => a.fechaRegistro),
      unicas.map((a) => a.motivo),
      unicas.map((a) => a.observacion),
    ],
  );
  return resultado.rowCount ?? 0;
}

/**
 * Contratos de SmartOLT (los que tienen historial de potencia), del PEOR al mejor según la potencia mínima
 * desde `desde`. limite = null → todos (en Postgres, LIMIT NULL no limita).
 * Los que solo tienen LOS o sin energía (sin potencia) quedan al final.
 */
export async function contratosParaBarrido(
  db: pg.Pool | pg.ClientBase,
  desde: string,
  limite: number | null,
): Promise<string[]> {
  const resultado = await db.query<{ contrato: string }>(
    `SELECT contrato
     FROM potencias_diarias
     WHERE fecha >= $1::date
     GROUP BY contrato
     ORDER BY min(minima_dbm) ASC NULLS LAST, contrato
     LIMIT $2`,
    [desde, limite],
  );
  return resultado.rows.map((fila) => fila.contrato);
}
export async function registrarConsulta(
  db: pg.Pool | pg.ClientBase,
  contrato: string,
  atencionesRecibidas: number,
): Promise<void> {
  await db.query(
    `INSERT INTO atenciones_consultas (contrato, consultado_en, atenciones_recibidas)
     VALUES ($1, now(), $2)
     ON CONFLICT (contrato) DO UPDATE SET
       consultado_en        = now(),
       atenciones_recibidas = EXCLUDED.atenciones_recibidas`,
    [contrato, atencionesRecibidas],
  );
}