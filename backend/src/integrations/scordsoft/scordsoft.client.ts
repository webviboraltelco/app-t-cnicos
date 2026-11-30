// archivo: backend/src/integrations/scordsoft/scordsoft.client.ts
import { z } from 'zod';
import { env } from '../../config/env.js';
import { aCodigoScordsoft } from '../../domain/contrato.js';
import { logger } from '../../utils/logger.js';
import { serviciosResponseSchema, type ScordsoftServicio } from './scordsoft.schemas.js';

const TIMEOUT_MS = 20_000;
const MAX_INTENTOS = 3;

export class ScordsoftError extends Error {
  constructor(
    message: string,
    public readonly codigo?: string,
  ) {
    super(message);
    this.name = 'ScordsoftError';
  }
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const conJitter = (ms: number) => ms + Math.floor(Math.random() * 500);

export class ScordsoftClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
  ) {}

  static desdeEnv(): ScordsoftClient {
    if (!env.SCORD_API_TOKEN) throw new ScordsoftError('Falta SCORD_API_TOKEN en el .env');
    return new ScordsoftClient(env.SCORD_BASE_URL.replace(/\/+$/, ''), env.SCORD_API_TOKEN);
  }

    async serviciosDeContrato(contrato: string): Promise<ScordsoftServicio[]> {
    if (!/^\d{1,8}$/.test(contrato)) throw new ScordsoftError(`Contrato inválido: ${contrato}`);
    const ruta = `/cliente/${aCodigoScordsoft(contrato)}/servicios`;

    for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
      let respuesta: Response;
      try {
        respuesta = await fetch(this.baseUrl + ruta, {
          headers: { Authorization: this.token, Accept: 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        if (intento === MAX_INTENTOS) throw new ScordsoftError(`Sin respuesta de Scordsoft en ${ruta}`);
        logger.warn({ ruta, intento }, 'Scordsoft no respondió, reintentando');
        await esperar(conJitter(1000 * 2 ** intento));
        continue;
      }

      if (respuesta.status === 429 || respuesta.status >= 500) {
        if (intento === MAX_INTENTOS) throw new ScordsoftError(`Scordsoft respondió HTTP ${respuesta.status}`);
        const segundos = Number(respuesta.headers.get('retry-after') ?? 0);
        await esperar(conJitter(segundos > 0 ? segundos * 1000 : 1000 * 2 ** intento));
        continue;
      }
      if (respuesta.status === 403) throw new ScordsoftError('Cloudflare/Scordsoft bloqueó la petición (403). No reintentar.');
      if (respuesta.status === 401) throw new ScordsoftError('Token de Scordsoft inválido o vencido (401)');
      if (!respuesta.ok) throw new ScordsoftError(`Scordsoft respondió HTTP ${respuesta.status}`);

      const cuerpo: unknown = await respuesta.json().catch(() => null);
      const datos = serviciosResponseSchema.safeParse(cuerpo);
      if (!datos.success) {
        logger.error({ ruta, problemas: z.prettifyError(datos.error) }, 'Respuesta de Scordsoft con formato inesperado');
        throw new ScordsoftError(`Respuesta inesperada de Scordsoft en ${ruta}`);
      }

            if (datos.data.codigo === "200" ) return datos.data.servicios;
      if (datos.data.codigo === "400") return [];
      throw new ScordsoftError(datos.data.mensaje ?? `Scordsoft respondió codigo ${datos.data.codigo}`, datos.data.codigo);
    }
    throw new ScordsoftError(`No se pudo completar la petición a ${ruta}`);
  }
}