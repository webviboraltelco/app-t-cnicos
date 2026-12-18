// archivo: backend/src/services/barrer-atenciones.service.ts
// Trae las atenciones de Scordsoft de los contratos de SmartOLT, uno por uno y con pausa, y las guarda.
import type pg from 'pg';
import {
  contratosParaBarrido,
  guardarAtenciones,
  registrarConsulta,
  type FilaAtencion,
} from '../db/atenciones.repository.js';
import { esEstadoDesconocido, esRevision, inicioVentana } from '../domain/atenciones.js';
import { fechaColombia } from '../domain/potencia.js';
import { ScordsoftError } from '../integrations/scordsoft/scordsoft.client.js';
import type { ScordsoftAtencion } from '../integrations/scordsoft/scordsoft.schemas.js';
import { logger } from '../utils/logger.js';

export interface OpcionesBarrido {
  /** null = todos los contratos */
  limite: number | null;
  /** Pausa entre contratos, para no saturar Scordsoft (y no ganarnos otro 403 de Cloudflare) */
  pausaMs: number;
  /** Cómo preguntarle a Scordsoft. Se inyecta para poder probar sin red. */
  consultar: (contrato: string) => Promise<ScordsoftAtencion[]>;
  esperar?: (ms: number) => Promise<void>;
  ahora?: Date;
}

const esperarReal = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 401 (token) o 403 (Cloudflare): seguir solo empeora las cosas. Se detiene el barrido. */
function esErrorQueDetiene(mensaje: string): boolean {
  return /\((401|403)\)/.test(mensaje);
}

function aFila(a: ScordsoftAtencion): FilaAtencion {
  return {
    idAtencion: a.idAtencion,
    tipo: a.TipoAtencion,
    esRevision: esRevision(a.TipoAtencion),
    estado: a.EstadoAtencion,
    fechaRegistro: a.FechaRegistro,
    motivo: a.Motivo,
    observacion: a.Observacion,
  };
}

export async function barrerAtenciones(pool: pg.Pool, opciones: OpcionesBarrido) {
  const esperar = opciones.esperar ?? esperarReal;
  const inicio = Date.now();
  const hoy = fechaColombia(opciones.ahora ?? new Date());

  // Orden de prioridad: la peor potencia de la última semana primero
  const contratos = await contratosParaBarrido(pool, inicioVentana(hoy, 7), opciones.limite);

  let ok = 0;
  let fallidos = 0;
  let atenciones = 0;
  let detenidoPor: string | null = null;
  const estadosDesconocidos = new Set<string>();

  for (const [indice, contrato] of contratos.entries()) {
    if (indice > 0) await esperar(opciones.pausaMs);
    try {
      const lista = await opciones.consultar(contrato);
      atenciones += await guardarAtenciones(pool, contrato, lista.map(aFila));
      // DESPUÉS de guardar: nunca queda marcado como consultado un contrato cuyas atenciones no se guardaron
      await registrarConsulta(pool, contrato, lista.length);
      for (const a of lista) if (esEstadoDesconocido(a.EstadoAtencion)) estadosDesconocidos.add(a.EstadoAtencion);
      ok++;
    } catch (err) {
      fallidos++;
      const motivo = err instanceof Error ? err.message : String(err);
      // El código que mandó Scordsoft en el cuerpo (ej. "401", "404"): sirve para entender respuestas nuevas
      const codigo = err instanceof ScordsoftError ? err.codigo : undefined;
      // Solo contrato, motivo y código: NUNCA la respuesta (trae observaciones con teléfonos)
      logger.warn({ contrato, motivo, codigo }, 'No se pudieron traer las atenciones del contrato');
      if (esErrorQueDetiene(motivo)) {
        detenidoPor = motivo;
        break;
      }
    }
  }

  if (estadosDesconocidos.size > 0) {
    logger.warn({ estados: [...estadosDesconocidos] }, 'Estados de atención desconocidos: NO se contaron como revisión');
  }

  return {
    contratos: contratos.length,
    ok,
    fallidos,
    atenciones,
    estadosDesconocidos: [...estadosDesconocidos],
    detenidoPor,
    duracionSegundos: Math.round((Date.now() - inicio) / 1000),
  };
}