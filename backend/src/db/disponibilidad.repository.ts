// archivo: backend/src/db/disponibilidad.repository.ts
// Lee de la base lo necesario para armar la disponibilidad de una caja. Solo lectura.
import type pg from 'pg';
import type { CajaParaDisponibilidad, ContratoGuardado, OnuEnPuerto } from '../domain/disponibilidad.js';

export interface CajaEncontrada extends CajaParaDisponibilidad {
  smartoltId: number;
  nombre: string;
}

/** Cajas vigentes con ese nombre (sin distinguir mayúsculas ni espacios). Puede haber 0, 1 o varias. */
export async function buscarCajasPorNombre(db: pg.Pool | pg.ClientBase, nombre: string): Promise<CajaEncontrada[]> {
  const { rows } = await db.query<{
    smartolt_id: number; nombre: string; numero_puertos: number | null; primer_puerto: 0 | 1; estado: 'PLANEADA' | 'INSTALADA';
  }>(
    `SELECT smartolt_id, nombre, numero_puertos, primer_puerto, estado
       FROM cajas
      WHERE lower(trim(nombre)) = lower(trim($1))
        AND eliminada_en IS NULL`,
    [nombre],
  );
  return rows.map((f) => ({
    smartoltId: f.smartolt_id,
    nombre: f.nombre,
    numeroPuertos: f.numero_puertos,
    primerPuerto: f.primer_puerto,
    estado: f.estado,
  }));
}

/** ONU vigentes bien ubicadas en la caja (las que tienen problema van al reporte "Por corregir"). */
export async function onusDeCaja(db: pg.Pool | pg.ClientBase, cajaId: number): Promise<OnuEnPuerto[]> {
  const { rows } = await db.query<{ contrato: string | null; puerto: number }>(
    `SELECT contrato, puerto
       FROM onus
      WHERE caja_smartolt_id = $1
        AND eliminada_en IS NULL
        AND problema_caja IS NULL
        AND puerto IS NOT NULL`,
    [cajaId],
  );
  return rows;
}

/** Último estado conocido de los contratos pedidos. */
export async function contratosGuardados(
  db: pg.Pool | pg.ClientBase,
  contratos: string[],
): Promise<Map<string, ContratoGuardado>> {
  const { rows } = await db.query<{
    contrato: string;
    wispro_estado: ContratoGuardado['wispro'];
    wispro_verificado_en: Date | null;
    scordsoft_estados: string[] | null;
    scordsoft_verificado_en: Date | null;
  }>(
    `SELECT contrato, wispro_estado, wispro_verificado_en, scordsoft_estados, scordsoft_verificado_en
       FROM contratos_estado
      WHERE contrato = ANY($1::text[])`,
    [contratos],
  );
  return new Map(
    rows.map((f) => [
      f.contrato,
      {
        wispro: f.wispro_estado,
        wisproVerificadoEn: f.wispro_verificado_en,
        scordsoft: f.scordsoft_estados,
        scordsoftVerificadoEn: f.scordsoft_verificado_en,
      },
    ]),
  );
}


// ===== Para la API =====

export interface CajaConUbicacion extends CajaEncontrada {
  zona: string | null;
  lat: number | null;
  lon: number | null;
}

const SELECT_CAJA = `
  SELECT smartolt_id, nombre, numero_puertos, primer_puerto, estado, zona,
         ST_Y(ubicacion::geometry) AS lat,
         ST_X(ubicacion::geometry) AS lon
    FROM cajas
   WHERE eliminada_en IS NULL`;

type FilaCajaUbicacion = {
  smartolt_id: number; nombre: string; numero_puertos: number | null; primer_puerto: 0 | 1;
  estado: 'PLANEADA' | 'INSTALADA'; zona: string | null; lat: number | null; lon: number | null;
};

function aCajaConUbicacion(f: FilaCajaUbicacion): CajaConUbicacion {
  return {
    smartoltId: f.smartolt_id, nombre: f.nombre, numeroPuertos: f.numero_puertos, primerPuerto: f.primer_puerto,
    estado: f.estado, zona: f.zona, lat: f.lat, lon: f.lon,
  };
}

/** Todas las cajas vigentes, ordenadas por nombre. */
export async function listarCajas(db: pg.Pool | pg.ClientBase): Promise<CajaConUbicacion[]> {
  const { rows } = await db.query<FilaCajaUbicacion>(`${SELECT_CAJA} ORDER BY nombre`);
  return rows.map(aCajaConUbicacion);
}

/** Una caja vigente por su id de SmartOLT, o null. */
export async function buscarCajaPorId(db: pg.Pool | pg.ClientBase, id: number): Promise<CajaConUbicacion | null> {
  const { rows } = await db.query<FilaCajaUbicacion>(`${SELECT_CAJA} AND smartolt_id = $1`, [id]);
  return rows[0] ? aCajaConUbicacion(rows[0]) : null;
}

/** ONU bien ubicadas de TODAS las cajas, agrupadas por caja (una sola consulta para la lista). */
export async function onusPorCaja(db: pg.Pool | pg.ClientBase): Promise<Map<number, OnuEnPuerto[]>> {
  const { rows } = await db.query<{ caja_smartolt_id: number; contrato: string | null; puerto: number }>(
    `SELECT caja_smartolt_id, contrato, puerto
       FROM onus
      WHERE caja_smartolt_id IS NOT NULL
        AND eliminada_en IS NULL
        AND problema_caja IS NULL
        AND puerto IS NOT NULL`,
  );
  const porCaja = new Map<number, OnuEnPuerto[]>();
  for (const f of rows) {
    porCaja.set(f.caja_smartolt_id, [...(porCaja.get(f.caja_smartolt_id) ?? []), { contrato: f.contrato, puerto: f.puerto }]);
  }
  return porCaja;
}