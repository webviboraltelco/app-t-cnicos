// archivo: backend/src/services/registrar-potencias.service.ts
// Convierte las ONU de una sincronización en lecturas y las suma al historial del día.
import type pg from 'pg';
import { sumarLecturasDelDia } from '../db/potencias.repository.js';
import { normalizarContrato } from '../domain/contrato.js';
import { fechaColombia, resumirLecturas } from '../domain/potencia.js';
import { aSenal } from '../integrations/smartolt/onus.adapter.js';
import type { SmartOltOnu } from '../integrations/smartolt/smartolt.schemas.js';

export async function registrarPotencias(pool: pg.Pool, onus: readonly SmartOltOnu[], ahora: Date = new Date()) {
  const lecturas = onus.map((o) => ({
    contrato: normalizarContrato(o.address), // solo el número del contrato
    estadoOptico: o.status || null,
    senalRx: aSenal(o.signal_1490),
  }));

  const filas = resumirLecturas(lecturas);
  const guardadas = await sumarLecturasDelDia(pool, fechaColombia(ahora), filas);
  return { contratos: filas.length, guardadas };
}