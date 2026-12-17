// archivo: backend/src/integrations/scordsoft/scordsoft.client.ts
import { z } from 'zod';
import { env } from '../../config/env.js';
import { aCodigoScordsoft } from '../../domain/contrato.js';
import { logger } from '../../utils/logger.js';
import {
  atencionesResponseSchema,
  serviciosResponseSchema,
  type ScordsoftAtencion,
  type ScordsoftServicio,
} from './scordsoft.schemas.js';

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

/** Todo esquema de respuesta de Scordsoft trae este sobre. */
type SobreScordsoft = { codigo: string; mensaje?: string | null };

/** Decide si una respuesta (que no es "200") significa "no hay datos" en vez de un error. */
type EsSinDatos = (sobre: SobreScordsoft) => boolean;

/** Servicios: "400" = el contrato no tiene servicios. */
const serviciosSinDatos: EsSinDatos = (s) => s.codigo === '400';

/**
 * Atenciones: Scordsoft responde codigo "401" + "No se encontraron atenciones para el cliente" (visto en Swagger
 * con 0100009999). Se exige TAMBIÉN el mensaje: "401" suele significar token inválido, y confundirlo con
 * "0 atenciones" marcaría a todos los clientes como "nunca piden revisión" sin que nadie se entere.
 */
const atencionesSinDatos: EsSinDatos = (s) =>
  s.codigo === '400' || (s.codigo === '401' && /no se encontraron atenciones/i.test(s.mensaje ?? ''));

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
    const datos = await this.pedir(`/cliente/${codigoDe(contrato)}/servicios`, serviciosResponseSchema, serviciosSinDatos);
    return datos?.servicios ?? []; // null = el contrato no tiene servicios
  }

  /** Las 10 atenciones más nuevas del contrato (límite de la API). La observación viene completa: no loguearla. */
  async atencionesDeContrato(contrato: string): Promise<ScordsoftAtencion[]> {
    const datos = await this.pedir(`/cliente/${codigoDe(contrato)}/atenciones`, atencionesResponseSchema, atencionesSinDatos);
    return datos?.atenciones ?? []; // null = "no se encontraron atenciones": son 0, no un error
  }

  /**
   * GET a Scordsoft con timeout, reintentos y validación zod.
   * Devuelve los datos si el codigo es "200", null si `esSinDatos` lo dice, y lanza error en lo demás.
   * Cada endpoint decide qué es "no hay datos": no todos responden igual.
   * SOLO GET: la plataforma nunca escribe en Scordsoft.
   */
  private async pedir<S extends z.ZodType<SobreScordsoft>>(
    ruta: string,
    esquema: S,
    esSinDatos: EsSinDatos,
  ): Promise<z.output<S> | null> {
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
      const datos = esquema.safeParse(cuerpo);
      if (!datos.success) {
        // prettifyError muestra rutas y reglas, no los valores: no expone observaciones
        logger.error({ ruta, problemas: z.prettifyError(datos.error) }, 'Respuesta de Scordsoft con formato inesperado');
        throw new ScordsoftError(`Respuesta inesperada de Scordsoft en ${ruta}`);
      }

      if (datos.data.codigo === '200') return datos.data;
      if (esSinDatos(datos.data)) return null;
      throw new ScordsoftError(datos.data.mensaje ?? `Scordsoft respondió codigo ${datos.data.codigo}`, datos.data.codigo);
    }
    throw new ScordsoftError(`No se pudo completar la petición a ${ruta}`);
  }
}

/** Valida el contrato ANTES de armar la URL: nada que no sean 1 a 8 dígitos llega a Scordsoft. */
function codigoDe(contrato: string): string {
  if (!/^\d{1,8}$/.test(contrato)) throw new ScordsoftError(`Contrato inválido: ${contrato}`);
  return aCodigoScordsoft(contrato);
}