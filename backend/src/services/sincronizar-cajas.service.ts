// archivo: backend/src/services/sincronizar-cajas.service.ts
// Orquesta la sincronización: traduce, compara, guarda e historial, TODO en una transacción.
import type pg from 'pg';
import { aCajaDb, type AvisoCaja, type CajaDb } from '../integrations/smartolt/cajas.adapter.js';
import type { SmartOltSplitter } from '../integrations/smartolt/smartolt.schemas.js';
import { detectarCambios, evaluarFusible, type ResultadoFusible } from '../domain/sincronizacion-cajas.js';
import {
  guardarCaja,
  leerCajasGuardadas,
  marcarEliminadas,
  registrarHistorial,
  type TipoHistorial,
} from '../db/cajas.repository.js';

export interface ResumenSincronizacion {
  recibidas: number;
  rechazadas: string[];
  guardadas: number;
  cambios: Partial<Record<TipoHistorial, number>>;
  avisos: { caja: string; aviso: AvisoCaja }[];
  fusible: ResultadoFusible;
}

/** Lo que guardamos en `despues` del historial: lo esencial de la caja, sin ruido. */
function resumenCaja(c: CajaDb) {
  return { nombre: c.nombre, estado: c.estado, lat: c.lat, lon: c.lon };
}

/**
 * Recibe las cajas YA descargadas de SmartOLT (así se puede probar sin SmartOLT)
 * y deja la tabla `cajas` igual a SmartOLT, registrando cada cambio en el historial.
 */
export async function sincronizarCajas(pool: pg.Pool, splitters: SmartOltSplitter[]): Promise<ResumenSincronizacion> {
  const ahora = new Date(); // una sola hora para toda la corrida
  const resumen: ResumenSincronizacion = {
    recibidas: splitters.length,
    rechazadas: [],
    guardadas: 0,
    cambios: {},
    avisos: [],
    fusible: { seguro: true },
  };
  const contar = (tipo: TipoHistorial) => {
    resumen.cambios[tipo] = (resumen.cambios[tipo] ?? 0) + 1;
  };

  // 1. Traducir (fuera de la transacción: no toca la base)
  const validas: CajaDb[] = [];
  for (const s of splitters) {
    const r = aCajaDb(s);
    if (!r.ok) {
      resumen.rechazadas.push(r.motivo);
      continue;
    }
    validas.push(r.caja);
    for (const aviso of r.avisos) resumen.avisos.push({ caja: r.caja.nombre, aviso });
  }

  // 2. Transacción: o se guarda todo, o nada
  const db = await pool.connect();
  try {
    await db.query('BEGIN');

    const guardadas = await leerCajasGuardadas(db);

    // 3. Guardar cada caja y registrar lo que cambió
    for (const caja of validas) {
      const antes = guardadas.get(caja.smartoltId);
      const cambios = detectarCambios(antes, caja);

      await guardarCaja(db, caja, ahora);
      resumen.guardadas++;

      for (const tipo of cambios) {
        await registrarHistorial(db, caja.smartoltId, tipo, antes ?? null, resumenCaja(caja), ahora);
        contar(tipo);
      }
    }

    // 4. Las que no llegaron: solo si el fusible lo permite
    const idsRecibidos = new Set(validas.map((c) => c.smartoltId));
    const vigentes = [...guardadas].filter(([, c]) => !c.eliminada);
    const faltantes = vigentes.filter(([id]) => !idsRecibidos.has(id)).map(([id]) => id);

    resumen.fusible = evaluarFusible(vigentes.length, validas.length);
    if (resumen.fusible.seguro) {
      const eliminadas = await marcarEliminadas(db, faltantes, ahora);
      for (const id of eliminadas) {
        await registrarHistorial(db, id, 'ELIMINADA', guardadas.get(id) ?? null, null, ahora);
        contar('ELIMINADA');
      }
    }

    await db.query('COMMIT');
    return resumen;
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release(); // devolver la conexión al pool, SIEMPRE
  }
}