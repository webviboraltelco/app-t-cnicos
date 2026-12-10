// archivo: backend/src/services/verificar-contratos.service.ts
// Consulta Wispro y Scordsoft por cada contrato que está en una caja y guarda el resultado (opción B).
import type pg from 'pg';
import {
  contratosEnCajas,
  guardarVerificacion,
  type EstadoWisproGuardable,
  type VerificacionContrato,
} from '../db/contratos.repository.js';

/**
 * Cómo se pregunta a cada sistema. Se reciben "desde afuera" para poder probar
 * el servicio con respuestas inventadas, sin llamar a las APIs reales.
 */
export interface Consultores {
  wispro: (contrato: string) => Promise<EstadoWisproGuardable>;
  scordsoft: (contrato: string) => Promise<string[]>;
}

export interface OpcionesVerificacion {
  cajaId?: number;  // solo los contratos de esta caja (botón "Verificar ahora")
  pausaMs?: number; // espera entre contratos para no saturar las APIs
}

export interface ResumenVerificacion {
  total: number;
  completos: number; // los dos sistemas respondieron
  conError: { contrato: string; error: string }[];
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Mensaje corto para guardar en la base (sin trazas largas). */
function mensajeCorto(sistema: string, err: unknown): string {
  const texto = err instanceof Error ? err.message : String(err);
  return `${sistema}: ${texto}`.slice(0, 200);
}

export async function verificarContratos(
  pool: pg.Pool,
  consultores: Consultores,
  opciones: OpcionesVerificacion = {},
): Promise<ResumenVerificacion> {
  const { cajaId, pausaMs = 500 } = opciones;
  const contratos = await contratosEnCajas(pool, cajaId);
  const resumen: ResumenVerificacion = { total: contratos.length, completos: 0, conError: [] };

  for (const [i, contrato] of contratos.entries()) {
    // Los dos sistemas a la vez; si uno falla, el otro NO se pierde
    const [w, s] = await Promise.allSettled([consultores.wispro(contrato), consultores.scordsoft(contrato)]);

    const errores: string[] = [];
    if (w.status === 'rejected') errores.push(mensajeCorto('Wispro', w.reason));
    if (s.status === 'rejected') errores.push(mensajeCorto('Scordsoft', s.reason));

    const verificacion: VerificacionContrato = {
      contrato,
      wispro: w.status === 'fulfilled' ? w.value : null,
      scordsoft: s.status === 'fulfilled' ? s.value : null,
      error: errores.length ? errores.join(' | ') : null,
    };

    // Cada contrato se guarda por separado: un fallo a la mitad no borra lo ya verificado
    await guardarVerificacion(pool, verificacion, new Date());

    if (verificacion.error) resumen.conError.push({ contrato, error: verificacion.error });
    else resumen.completos++;

    if (i < contratos.length - 1) await esperar(pausaMs);
  }

  return resumen;
}