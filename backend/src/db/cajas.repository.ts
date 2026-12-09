// archivo: backend/src/db/cajas.repository.ts
// Única capa que escribe SQL de la tabla `cajas` y `cajas_historial`.
// Recibe un `db` (una conexión) para que quien llama decida la transacción.
import type pg from 'pg';
import type { CajaDb } from '../integrations/smartolt/cajas.adapter.js';
import type { CajaAnterior } from '../domain/sincronizacion-cajas.js';

export type TipoHistorial = 'CREADA' | 'MOVIDA' | 'RENOMBRADA' | 'INSTALADA' | 'ELIMINADA' | 'REAPARECIO';

interface FilaCaja {
  smartolt_id: number;
  nombre: string;
  estado: 'PLANEADA' | 'INSTALADA';
  lat: number | null;
  lon: number | null;
  eliminada: boolean;
}

/** Todas las cajas guardadas (vigentes y eliminadas), indexadas por id de SmartOLT. */
export async function leerCajasGuardadas(db: pg.ClientBase): Promise<Map<number, CajaAnterior>> {
  const { rows } = await db.query<FilaCaja>(`
    SELECT smartolt_id,
           nombre,
           estado,
           ST_Y(ubicacion::geometry) AS lat,
           ST_X(ubicacion::geometry) AS lon,
           eliminada_en IS NOT NULL  AS eliminada
      FROM cajas
  `);

  return new Map(
    rows.map((f) => [f.smartolt_id, { nombre: f.nombre, estado: f.estado, lat: f.lat, lon: f.lon, eliminada: f.eliminada }]),
  );
}

/** Inserta la caja o, si ya existe, la actualiza (y la "revive" si estaba eliminada). */
export async function guardarCaja(db: pg.ClientBase, caja: CajaDb, ahora: Date): Promise<void> {
  await db.query(
    `
    INSERT INTO cajas (smartolt_id, nombre, numero_puertos, primer_puerto, zona, ubicacion, nota, estado, eliminada_en, sincronizado_en)
    VALUES (
      $1, $2, $3, $4, $5,
      CASE WHEN $6::float8 IS NULL OR $7::float8 IS NULL THEN NULL
           ELSE ST_SetSRID(ST_MakePoint($7::float8, $6::float8), 4326)::geography END,
      $8, $9, NULL, $10
    )
    ON CONFLICT (smartolt_id) DO UPDATE SET
      nombre          = EXCLUDED.nombre,
      numero_puertos  = EXCLUDED.numero_puertos,
      primer_puerto   = EXCLUDED.primer_puerto,
      zona            = EXCLUDED.zona,
      ubicacion       = EXCLUDED.ubicacion,
      nota            = EXCLUDED.nota,
      estado          = EXCLUDED.estado,
      eliminada_en    = NULL,
      sincronizado_en = EXCLUDED.sincronizado_en,
      actualizado_en  = now()
    `,
    [
      caja.smartoltId, caja.nombre, caja.numeroPuertos, caja.primerPuerto, caja.zona,
      caja.lat, caja.lon,
      caja.nota, caja.estado, ahora,
    ],
  );
}

/** Marca como eliminadas (borrado lógico) las cajas indicadas que sigan vigentes. Devuelve las afectadas. */
export async function marcarEliminadas(db: pg.ClientBase, ids: number[], ahora: Date): Promise<number[]> {
  if (ids.length === 0) return [];
  const { rows } = await db.query<{ smartolt_id: number }>(
    `UPDATE cajas
        SET eliminada_en = $2, actualizado_en = now()
      WHERE smartolt_id = ANY($1::int[])
        AND eliminada_en IS NULL
      RETURNING smartolt_id`,
    [ids, ahora],
  );
  return rows.map((f) => f.smartolt_id);
}

/** Agrega una fila al historial. `antes`/`despues` se guardan como JSON. */
export async function registrarHistorial(
  db: pg.ClientBase,
  cajaId: number,
  tipo: TipoHistorial,
  antes: unknown,
  despues: unknown,
  ahora: Date,
): Promise<void> {
  await db.query(
    `INSERT INTO cajas_historial (caja_smartolt_id, tipo, antes, despues, detectado_en)
     VALUES ($1, $2, $3, $4, $5)`,
    [cajaId, tipo, antes === null ? null : JSON.stringify(antes), despues === null ? null : JSON.stringify(despues), ahora],
  );
}