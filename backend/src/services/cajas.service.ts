// archivo: backend/src/services/cajas.service.ts
// Casos de uso de la API de cajas: lee de la base y arma la respuesta. No sabe nada de HTTP.
import type pg from 'pg';
import { disponibilidadCaja, type Disponibilidad } from '../domain/disponibilidad.js';
import {
  buscarCajaPorId,
  contratosGuardados,
  listarCajas,
  onusDeCaja,
  onusPorCaja,
  type CajaConUbicacion,
} from '../db/disponibilidad.repository.js';
import type { CajaPuertos, CajaResumen, CajasLista } from '../schemas/cajas.schemas.js';

function aResumen(caja: CajaConUbicacion, d: Disponibilidad): CajaResumen {
  return {
    id: caja.smartoltId,
    nombre: caja.nombre,
    estado: caja.estado,
    zona: caja.zona,
    lat: caja.lat,
    lon: caja.lon,
    numeroPuertos: caja.numeroPuertos,
    libres: d.libres,
    vendibles: d.vendibles,
  };
}

/** Todas las cajas con sus libres y vendibles. 3 consultas en total, sin importar cuántas cajas haya. */
export async function obtenerCajas(pool: pg.Pool, ahora = new Date()): Promise<CajasLista> {
  const [cajas, onus] = await Promise.all([listarCajas(pool), onusPorCaja(pool)]);
  const todosLosContratos = [...onus.values()].flat().flatMap((o) => (o.contrato ? [o.contrato] : []));
  const contratos = await contratosGuardados(pool, todosLosContratos);

  const resumen = cajas.map((caja) => aResumen(caja, disponibilidadCaja(caja, onus.get(caja.smartoltId) ?? [], contratos, ahora)));
  return { total: resumen.length, cajas: resumen };
}

/** Una caja con sus puertos, o null si no existe. */
export async function obtenerPuertosDeCaja(pool: pg.Pool, id: number, ahora = new Date()): Promise<CajaPuertos | null> {
  const caja = await buscarCajaPorId(pool, id);
  if (!caja) return null;

  const onus = await onusDeCaja(pool, id);
  const contratos = await contratosGuardados(pool, onus.flatMap((o) => (o.contrato ? [o.contrato] : [])));
  const d = disponibilidadCaja(caja, onus, contratos, ahora);

  return {
    caja: aResumen(caja, d),
    problemaCaja: d.problemaCaja,
    puertos: d.puertos.map((p) => ({ ...p, verificadoEn: p.verificadoEn?.toISOString() ?? null })),
  };
}