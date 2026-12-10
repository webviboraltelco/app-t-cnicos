// archivo: backend/src/services/sincronizar-onus.service.ts
// Deja la tabla `onus` igual a SmartOLT, en una transacción. Requiere las cajas ya sincronizadas.
import type pg from 'pg';
import { aOnuDb, indexarCajas, type OnuDb, type ProblemaCaja } from '../integrations/smartolt/onus.adapter.js';
import type { SmartOltOnu } from '../integrations/smartolt/smartolt.schemas.js';
import { evaluarFusible, type ResultadoFusible } from '../domain/sincronizacion-cajas.js';
import { contarOnusVigentes, guardarOnus, leerCajasParaOnu, marcarOnusEliminadas } from '../db/onus.repository.js';

export interface ResumenSincronizacionOnus {
  recibidas: number;
  rechazadas: string[];
  guardadas: number;
  eliminadas: number;
  problemas: Partial<Record<ProblemaCaja, number>>;
  fusible: ResultadoFusible;
}

export async function sincronizarOnus(pool: pg.Pool, recibidas: SmartOltOnu[]): Promise<ResumenSincronizacionOnus> {
  const ahora = new Date();
  const resumen: ResumenSincronizacionOnus = {
    recibidas: recibidas.length,
    rechazadas: [],
    guardadas: 0,
    eliminadas: 0,
    problemas: {},
    fusible: { seguro: true },
  };

  const db = await pool.connect();
  try {
    await db.query('BEGIN');

    // 1. Las cajas se leen DENTRO de la transacción: así todas las ONU se ubican con la misma foto
    const cajas = indexarCajas(await leerCajasParaOnu(db));

    // 2. Traducir (puro, rápido)
    const validas: OnuDb[] = [];
    const vistos = new Set<string>();
    for (const o of recibidas) {
      const r = aOnuDb(o, cajas);
      if (!r.ok) {
        resumen.rechazadas.push(r.motivo);
        continue;
      }
      if (vistos.has(r.onu.smartoltId)) {
        resumen.rechazadas.push(`ONU ${r.onu.smartoltId} repetida en la respuesta de SmartOLT`);
        continue;
      }
      vistos.add(r.onu.smartoltId);
      validas.push(r.onu);
      if (r.onu.problemaCaja) {
        resumen.problemas[r.onu.problemaCaja] = (resumen.problemas[r.onu.problemaCaja] ?? 0) + 1;
      }
    }

    // 3. Fusible ANTES de escribir: si la respuesta no es creíble, no se toca nada
    resumen.fusible = evaluarFusible(await contarOnusVigentes(db), validas.length, 'ONU');

    // 4. Guardar en lotes
    await guardarOnus(db, validas, ahora);
    resumen.guardadas = validas.length;

    // 5. Las que no llegaron: solo con fusible seguro
    if (resumen.fusible.seguro) {
      resumen.eliminadas = await marcarOnusEliminadas(db, [...vistos], ahora);
    }

    await db.query('COMMIT');
    return resumen;
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
}