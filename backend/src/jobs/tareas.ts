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
import { registrarPotencias } from '../services/registrar-potencias.service.js';
import { barrerAtenciones } from '../services/barrer-atenciones.service.js';
import { PAUSA_BARRIDO_ATENCIONES_MS } from './definiciones.js';


export async function tareaSincronizarRed() {
  const smartolt = SmartOltClient.desdeEnv();
  const pool = obtenerPool();

  const cajas = await sincronizarCajas(pool, await smartolt.listarSplitters());

  const onus: SmartOltOnu[] = [];
  for await (const pagina of smartolt.listarOnus()) onus.push(...pagina);
  const r = await sincronizarOnus(pool, onus);

  // Fase 1a: historial de potencias. Si falla, se registra el error pero NO tumba la sincronización:
  // el mapa y los puertos importan más que el historial
  let potencias: { contratos: number; guardadas: number } | { error: string };
  try {
    potencias = await registrarPotencias(pool, onus);
  } catch (err) {
    logger.error({ err }, 'No se pudo guardar el historial de potencias');
    potencias = { error: err instanceof Error ? err.message : String(err) };
  }

  // Fase 0: cuánto cupo de SmartOLT gastó esta sincronización y cuánto queda en la hora
  const consumo = smartolt.consumo();
  if (cupoBajo(consumo)) {
    logger.warn({ consumo }, '⚠️ Queda poco cupo de la API de SmartOLT en esta hora');
  }

  // UN solo return, al final, cuando ya existen todas las variables
  return {
    cajas: { recibidas: cajas.recibidas, cambios: cajas.cambios, fusibleSeguro: cajas.fusible.seguro },
    onus: { recibidas: r.recibidas, eliminadas: r.eliminadas, fusibleSeguro: r.fusible.seguro },
    potencias,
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

export async function tareaBarrerAtenciones() {
  const scordsoft = ScordsoftClient.desdeEnv();
  const resultado = await barrerAtenciones(obtenerPool(), {
    limite: null,
    pausaMs: PAUSA_BARRIDO_ATENCIONES_MS,
    consultar: (contrato) => scordsoft.atencionesDeContrato(contrato),
  });

  if (resultado.detenidoPor) {
    logger.error({ resultado }, 'El barrido de atenciones se detuvo antes de terminar');
    throw new Error(`Barrido detenido: ${resultado.detenidoPor}`);
  }
  return resultado;
}