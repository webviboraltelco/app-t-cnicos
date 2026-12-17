// archivo: backend/src/db/estudio.repository.ts
// Consultas del estudio. SOLO LECTURA y siempre parametrizadas.
// Los "::int", "::float8" y "::text" evitan sorpresas de pg: numeric y count llegan como texto,
// y date llega como un Date en hora local (que puede correr el día).
import type pg from 'pg';
import type { FilaEstudio } from '../domain/estudio.js';

type Db = pg.Pool | pg.ClientBase;

/** Una fila por contrato YA CONSULTADO en Scordsoft, con sus revisiones y su potencia en la ventana. */
export async function filasEstudio(
  db: Db,
  desde: string,
  hasta: string,
  estadosQueCuentan: readonly string[],
): Promise<FilaEstudio[]> {
  const resultado = await db.query<FilaEstudio>(
    `WITH pot AS (
       SELECT contrato,
              min(minima_dbm)                                          AS minima,
              round(sum(suma_dbm) / nullif(sum(con_potencia), 0), 2)   AS promedio,
              count(*) FILTER (WHERE malas > 0)                        AS dias_mala,
              count(*) FILTER (WHERE regulares > 0)                    AS dias_regular,
              count(*) FILTER (WHERE con_potencia > 0)                 AS dias_con_potencia
       FROM potencias_diarias
       WHERE fecha BETWEEN $1::date AND $2::date
       GROUP BY contrato
     ),
     rev AS (
       SELECT contrato, count(*) AS revisiones, max(fecha_registro) AS ultima
       FROM atenciones
       WHERE es_revision
         AND estado = ANY($3::text[])
         AND fecha_registro BETWEEN $1::date AND $2::date
       GROUP BY contrato
     ),
     todas AS (
       SELECT contrato, count(*) AS total, min(fecha_registro) AS mas_antigua
       FROM atenciones
       GROUP BY contrato
     )
     SELECT c.contrato,
            coalesce(r.revisiones, 0)::int          AS "revisiones",
            r.ultima::text                          AS "ultimaRevision",
            coalesce(t.total, 0)::int               AS "totalAtenciones",
            t.mas_antigua::text                     AS "atencionMasAntigua",
            p.minima::float8                        AS "minimaDbm",
            p.promedio::float8                      AS "promedioDbm",
            coalesce(p.dias_mala, 0)::int           AS "diasMala",
            coalesce(p.dias_regular, 0)::int        AS "diasRegular",
            coalesce(p.dias_con_potencia, 0)::int   AS "diasConPotencia"
     FROM atenciones_consultas c
     LEFT JOIN rev   r USING (contrato)
     LEFT JOIN todas t USING (contrato)
     LEFT JOIN pot   p USING (contrato)`,
    [desde, hasta, estadosQueCuentan],
  );
  return resultado.rows;
}

export interface CoberturaEstudio {
  contratosConsultados: number;
  contratosEnSmartOlt: number;
  ultimaConsulta: Date | null;
  /** Primer día con historial de potencia: antes de esa fecha la gráfica no tiene datos */
  potenciaDesde: string | null;
}

/** Cuánto del estudio está completo: "1.431 de 1.435 consultados" y desde cuándo hay potencia. */
export async function coberturaEstudio(db: Db, desde: string): Promise<CoberturaEstudio> {
  const resultado = await db.query<CoberturaEstudio>(
    `SELECT (SELECT count(*) FROM atenciones_consultas)::int                                   AS "contratosConsultados",
            (SELECT count(DISTINCT contrato) FROM potencias_diarias WHERE fecha >= $1::date)::int AS "contratosEnSmartOlt",
            (SELECT max(consultado_en) FROM atenciones_consultas)                              AS "ultimaConsulta",
            (SELECT min(fecha) FROM potencias_diarias)::text                                   AS "potenciaDesde"`,
    [desde],
  );
  const fila = resultado.rows[0];
  if (!fila) throw new Error('La consulta de cobertura no devolvió filas');
  return fila;
}

export interface PotenciaDia {
  fecha: string;
  minimaDbm: number | null;
  maximaDbm: number | null;
  promedioDbm: number | null;
  buenas: number;
  regulares: number;
  malas: number;
  los: number;
  sinEnergia: number;
  offline: number;
  sinDato: number;
}

/** El historial día a día de UN contrato: la gráfica del detalle. */
export async function potenciaDiariaDeContrato(db: Db, contrato: string, desde: string, hasta: string): Promise<PotenciaDia[]> {
  const resultado = await db.query<PotenciaDia>(
    `SELECT fecha::text                                                   AS "fecha",
            minima_dbm::float8                                            AS "minimaDbm",
            maxima_dbm::float8                                            AS "maximaDbm",
            round(suma_dbm / nullif(con_potencia, 0), 2)::float8          AS "promedioDbm",
            buenas, regulares, malas, los,
            sin_energia                                                   AS "sinEnergia",
            offline,
            sin_dato                                                      AS "sinDato"
     FROM potencias_diarias
     WHERE contrato = $1 AND fecha BETWEEN $2::date AND $3::date
     ORDER BY fecha`,
    [contrato, desde, hasta],
  );
  return resultado.rows;
}

export interface AtencionGuardada {
  idAtencion: number;
  tipo: string;
  esRevision: boolean;
  estado: string;
  fechaRegistro: string;
  motivo: string | null;
  observacion: string | null; // completa, con teléfonos: SOLO para el detalle de ADMIN
}

/** Las atenciones guardadas de UN contrato, de la más nueva a la más vieja (máximo 50). */
export async function atencionesGuardadasDeContrato(db: Db, contrato: string): Promise<AtencionGuardada[]> {
  const resultado = await db.query<Omit<AtencionGuardada, 'idAtencion'> & { idAtencion: string }>(
    `SELECT id_atencion::text      AS "idAtencion",
            tipo,
            es_revision            AS "esRevision",
            estado,
            fecha_registro::text   AS "fechaRegistro",
            motivo,
            observacion
     FROM atenciones
     WHERE contrato = $1
     ORDER BY fecha_registro DESC, id_atencion DESC
     LIMIT 50`,
    [contrato],
  );
  // bigint llega como texto: se convierte aquí para que el resto del código vea un número
  return resultado.rows.map((fila) => ({ ...fila, idAtencion: Number(fila.idAtencion) }));
}