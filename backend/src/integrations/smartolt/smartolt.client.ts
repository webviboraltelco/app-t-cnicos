// archivo: backend/src/integrations/smartolt/smartolt.client.ts
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { leerLimites, type ConsumoSmartOlt } from './smartolt.limites.js';
import {
  errorResponseSchema,
  ONU_CAMPOS,
  onusPageResponseSchema,
  splittersResponseSchema,
  type SmartOltOnu,
  type SmartOltSplitter,
} from './smartolt.schemas.js';

const TIMEOUT_MS = 20_000;
const MAX_INTENTOS = 3;
const PAUSA_ENTRE_LLAMADAS_MS = 300;
const TAMANO_PAGINA = 100;

export class SmartOltError extends Error {
  constructor(
    message: string,
    public readonly codigo?: string,
  ) {
    super(message);
    this.name = 'SmartOltError';
  }
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Agrega entre 0 y 500 ms al azar, como recomienda SmartOLT. */
const conJitter = (ms: number) => ms + Math.floor(Math.random() * 500);

export class SmartOltClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  /** Llamadas hechas por ESTE cliente y el último cupo que informó SmartOLT. */
  private consumoActual: ConsumoSmartOlt = { llamadas: 0, restantesEnLaHora: null, limitePorHora: null };

  constructor(subdomain: string, apiKey: string) {
    this.baseUrl = `https://${subdomain}.smartolt.com/api`;
    this.apiKey = apiKey;
  }

  /** Crea el cliente a partir del .env, o falla con un mensaje claro. */
  static desdeEnv(): SmartOltClient {
    if (!env.SMARTOLT_SUBDOMAIN || !env.SMARTOLT_API_KEY) {
      throw new SmartOltError('Faltan SMARTOLT_SUBDOMAIN o SMARTOLT_API_KEY en el .env');
    }
    return new SmartOltClient(env.SMARTOLT_SUBDOMAIN, env.SMARTOLT_API_KEY);
  }

  /**
   * Hace una petición GET, maneja límites (429), reintentos y errores,
   * y valida la respuesta con el esquema de Zod que se le pase.
   */
  private async get<T>(ruta: string, schema: z.ZodType<T>, params?: Record<string, string>): Promise<T> {
    const url = new URL(this.baseUrl + ruta);
    for (const [clave, valor] of Object.entries(params ?? {})) url.searchParams.set(clave, valor);

    for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
      let respuesta: Response;
      try {
        respuesta = await fetch(url, {
          headers: { 'X-Token': this.apiKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (error) {
        // Error de red o timeout: reintentamos con espera creciente.
        if (intento === MAX_INTENTOS) throw new SmartOltError(`Sin respuesta de SmartOLT en ${ruta}`);
        logger.warn({ ruta, intento }, 'SmartOLT no respondió, reintentando');
        await esperar(conJitter(1000 * 2 ** intento));
        continue;
      }

      this.registrarConsumo(respuesta); // toda respuesta gasta cupo, también los 429 y 5xx

      // Límite de uso: esperamos lo que diga Retry-After.
      if (respuesta.status === 429) {
        const segundos = Number(respuesta.headers.get('retry-after') ?? '10');
        if (intento === MAX_INTENTOS) throw new SmartOltError('Límite de la API de SmartOLT alcanzado', 'rate_limit');
        logger.warn({ ruta, segundos }, 'Límite de SmartOLT alcanzado, esperando');
        await esperar(conJitter(segundos * 1000));
        continue;
      }

      // Errores del servidor (5xx): reintentamos.
      if (respuesta.status >= 500) {
        if (intento === MAX_INTENTOS) throw new SmartOltError(`SmartOLT respondió ${respuesta.status} en ${ruta}`);
        await esperar(conJitter(1000 * 2 ** intento));
        continue;
      }

      const cuerpo: unknown = await respuesta.json().catch(() => null);

      // SmartOLT indica error con status: false (a veces con HTTP 200).
      const error = errorResponseSchema.safeParse(cuerpo);
      if (error.success) {
        throw new SmartOltError(error.data.error ?? `Error de SmartOLT en ${ruta}`, error.data.error_code);
      }
      if (!respuesta.ok) {
        throw new SmartOltError(`SmartOLT respondió HTTP ${respuesta.status} en ${ruta}`);
      }

      // Validamos la forma de la respuesta antes de usarla.
      const datos = schema.safeParse(cuerpo);
      if (!datos.success) {
        logger.error({ ruta, problemas: z.prettifyError(datos.error) }, 'Respuesta de SmartOLT con formato inesperado');
        throw new SmartOltError(`Respuesta inesperada de SmartOLT en ${ruta}`, 'formato_inesperado');
      }
      return datos.data;
    }

    throw new SmartOltError(`No se pudo completar la petición a ${ruta}`);
  }

  private registrarConsumo(respuesta: Response): void {
    const { limite, restantes } = leerLimites(respuesta.headers);
    this.consumoActual = {
      llamadas: this.consumoActual.llamadas + 1,
      // si una respuesta no trae el encabezado, conservamos el último valor conocido
      restantesEnLaHora: restantes ?? this.consumoActual.restantesEnLaHora,
      limitePorHora: limite ?? this.consumoActual.limitePorHora,
    };
  }

  /** Cuántas llamadas hizo este cliente y cuánto cupo queda según SmartOLT. */
  consumo(): ConsumoSmartOlt {
    return { ...this.consumoActual };
  }

  /** Lista todos los splitters (cajas NAP). */
  async listarSplitters(): Promise<SmartOltSplitter[]> {
    const datos = await this.get('/system/get_odbs', splittersResponseSchema);
    return datos.response;
  }

  /**
   * Recorre página por página el detalle de todas las ONU.
   * Usa paginación porque SmartOLT bloquea la exportación completa después de 15 llamadas por hora.
   */
  async *listarOnus(filtros: Record<string, string> = {}): AsyncGenerator<SmartOltOnu[]> {
    let pagina = 1;
    let totalPaginas = 1;

    do {
      const datos = await this.get('/onu/get_all_onus_details', onusPageResponseSchema, {
        ...filtros,
        page: String(pagina),
        page_size: String(TAMANO_PAGINA),
        fields: ONU_CAMPOS.join(','),
      });

      if (pagina === 1 && datos.total_pages !== undefined) totalPaginas = datos.total_pages;
      yield datos.onus;

      pagina++;
      if (pagina <= totalPaginas) await esperar(conJitter(PAUSA_ENTRE_LLAMADAS_MS));
    } while (pagina <= totalPaginas);
  }
}