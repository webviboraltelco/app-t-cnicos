// archivo: backend/src/jobs/tareas.ts
// Lo que hace cada tarea. Reutiliza los mismos servicios que los scripts manuales.
import { obtenerPool } from '../db/pool.js';
import { SmartOltClient } from '../integrations/smartolt/smartolt.client.js';
import { cupoBajo } from '../integrations/smartolt/smartolt.limites.js';
import type { SmartOltOnu } from '../integrations/smartolt/smartolt.schemas.js';
import { ScordsoftClient } from '../integrations/scordsoft/scordsoft.client.js';
import { aEstadosInternet } from '../integrations/scordsoft/scordsoft.adapter.js';
import { WisproClient } from '../integrations/wispro/wispro.client.js';
import { aEstadoWispro } from '../integrations/wispro/wispro.adapter.js';
import { sincronizarCajas } from '../services/sincronizar-cajas.service.js';
import { sincronizarOnus } from '../services/sincronizar-onus.service.js';
import {
  verificarContratos,
  type Consultores,
  type ResumenVerificacion,
} from '../services/verificar-contratos.service.js';
import { logger } from '../utils/logger.js';
import type { DatosVerificarCaja } from './definiciones.js';

/** Cajas y después ONU. Devuelve un resumen corto para el log. */
export async function tareaSincronizarRed() {
  const smartolt = SmartOltClient.desdeEnv();
  const pool = obtenerPool();

  const cajas = await sincronizarCajas(pool, await smartolt.listarSplitters());

  const onus: SmartOltOnu[] = [];
  for await (const pagina of smartolt.listarOnus()) onus.push(...pagina);
  const r = await sincronizarOnus(pool, onus);

  // Fase 0: cuánto cupo de SmartOLT gastó esta sincronización y cuánto queda en la hora
  const consumo = smartolt.consumo();
  if (cupoBajo(consumo)) {
    logger.warn({ consumo }, '⚠️ Queda poco cupo de la API de SmartOLT en esta hora');
  }

  return {
    cajas: { recibidas: cajas.recibidas, cambios: cajas.cambios, fusibleSeguro: cajas.fusible.seguro },
    onus: { recibidas: r.recibidas, eliminadas: r.eliminadas, fusibleSeguro: r.fusible.seguro },
    smartolt: consumo,
  };
}

/** Cómo preguntar a Wispro y Scordsoft. Lo comparten la verificación general y la de una caja. */
function crearConsultores(): Consultores {
  const wispro = WisproClient.desdeEnv();
  const scordsoft = ScordsoftClient.desdeEnv();
  return {
    wispro: async (contrato) => {
      const estado = aEstadoWispro(await wispro.buscarPorNumeroContrato(contrato));
      if (estado === 'SIN_RESPUESTA') throw new Error('respuesta vacía');
      return estado;
    },
    scordsoft: async (contrato) => aEstadosInternet(await scordsoft.serviciosDeContrato(contrato)),
  };
}

/** Resumen corto: para el log y para la respuesta de la API (nunca datos de clientes). */
function resumir(r: ResumenVerificacion) {
  return { total: r.total, completos: r.completos, conError: r.conError.length };
}

export async function tareaVerificarContratos() {
  return resumir(await verificarContratos(obtenerPool(), crearConsultores()));
}

/** "Verificar ahora": solo los contratos de una caja. */
export async function tareaVerificarCaja({ cajaId }: DatosVerificarCaja) {
  const r = await verificarContratos(obtenerPool(), crearConsultores(), { cajaId });
  return { cajaId, ...resumir(r) };
}