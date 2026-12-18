// archivo: backend/src/integrations/wispro/wispro.client.ts
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  clienteDiagnosticoSchema,
  coberturaSchema,
  contratoDiagnosticoSchema,
  contratoSchema,
  errorResponseSchema,
  nodoSchema,
  paginaSchema,
  type WisproContrato,
} from './wispro.schemas.js';

const TIMEOUT_MS = 20_000;
const MAX_INTENTOS = 3;
const TAMANO_PAGINA = 200; // Wispro permite hasta 1000; 200 es un buen equilibrio.
const PAUSA_ENTRE_PAGINAS_MS = 300;

export class WisproError extends Error {
  constructor(
    message: string,
    public readonly codigo?: number,
  ) {
    super(message);
    this.name = 'WisproError';
  }
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const conJitter = (ms: number) => ms + Math.floor(Math.random() * 500);

/**
 * Cliente de SOLO LECTURA para Wispro.
 * Importante: el token de Wispro sí puede escribir (pagos, MikroTik, nodos...),
 * por eso este cliente solo expone métodos GET.
 */
export class WisproClient {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
  ) {}

  static desdeEnv(): WisproClient {
    if (!env.WISPRO_API_TOKEN) throw new WisproError('Falta WISPRO_API_TOKEN en el .env');
    return new WisproClient(env.WISPRO_BASE_URL.replace(/\/+$/, ''), env.WISPRO_API_TOKEN);
  }

  private async get<T>(ruta: string, schema: z.ZodType<T>, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(this.baseUrl + ruta);
    for (const [clave, valor] of Object.entries(params)) url.searchParams.set(clave, valor);

    for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
      let respuesta: Response;
      try {
        respuesta = await fetch(url, {
          headers: { Authorization: this.token, Accept: 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        if (intento === MAX_INTENTOS) throw new WisproError(`Sin respuesta de Wispro en ${ruta}`);
        logger.warn({ ruta, intento }, 'Wispro no respondió, reintentando');
        await esperar(conJitter(1000 * 2 ** intento));
        continue;
      }

      const cuerpo: unknown = await respuesta.json().catch(() => null);

      // Wispro casi siempre responde HTTP 200; el estado real viene en cuerpo.status.
      const error = errorResponseSchema.safeParse(cuerpo);
      const statusReal = error.success ? error.data.status : respuesta.status;

      // 429 / 5xx (en HTTP o en el cuerpo): reintentamos.
      if (statusReal === 429 || statusReal >= 500) {
        if (intento === MAX_INTENTOS) throw new WisproError(`Wispro respondió ${statusReal} en ${ruta}`, statusReal);
        const segundos = Number(respuesta.headers.get('retry-after') ?? 0);
        await esperar(conJitter(segundos > 0 ? segundos * 1000 : 1000 * 2 ** intento));
        continue;
      }

      if (error.success) {
        const mensajes: Record<number, string> = {
          401: 'Token de Wispro inválido o vencido',
          402: 'Wispro rechazó la petición (402: revisar estado de la cuenta)',
          404: `No encontrado en Wispro: ${ruta}`,
        };
        throw new WisproError(mensajes[statusReal] ?? error.data.message ?? `Error ${statusReal} en ${ruta}`, statusReal);
      }
      if (!respuesta.ok) throw new WisproError(`Wispro respondió HTTP ${respuesta.status} en ${ruta}`, respuesta.status);

      const datos = schema.safeParse(cuerpo);
      if (!datos.success) {
        logger.error({ ruta, problemas: z.prettifyError(datos.error) }, 'Respuesta de Wispro con formato inesperado');
        throw new WisproError(`Respuesta inesperada de Wispro en ${ruta}`);
      }
      return datos.data;
    }
    throw new WisproError(`No se pudo completar la petición a ${ruta}`);
  }

  /** Recorre todas las páginas de una colección. */
  private async *paginar<T extends z.ZodType>(ruta: string, item: T, filtros: Record<string, string> = {}) {
    const schema = paginaSchema(item);
    let pagina = 1;
    let totalPaginas = 1;
    do {
      const datos = await this.get(ruta, schema, { ...filtros, page: String(pagina), per_page: String(TAMANO_PAGINA) });
      totalPaginas = datos.meta.pagination?.total_pages ?? 1;
      yield datos.data as z.infer<T>[];
      pagina++;
      if (pagina <= totalPaginas) await esperar(conJitter(PAUSA_ENTRE_PAGINAS_MS));
    } while (pagina <= totalPaginas);
  }

  /**
   * Busca por el NÚMERO DE CONTRATO de Viboral (el mismo de SmartOLT y Scordsoft).
   * En Wispro ese número está guardado como "ID personalizado" del cliente (custom_id),
   * por eso filtramos con client_custom_id_eq y NO con public_id.
   * Devuelve una lista: normalmente 0 (retirado/no existe) o 1; más de 1 es una anomalía.
   */
  async buscarPorNumeroContrato(numero: string): Promise<WisproContrato[]> {
    const datos = await this.get('/contracts', paginaSchema(contratoSchema), { client_custom_id_eq: numero });
    return datos.data;
  }

  listarContratos(filtros: Record<string, string> = {}) {
    return this.paginar('/contracts', contratoSchema, filtros);
  }

  /** Nodos de la red (torres de radio). Solo lectura. */
  listarNodos() {
    return this.paginar('/nodes', nodoSchema);
  }

  /** Coberturas (sectores/AP) de los nodos. Solo lectura. */
  listarCoberturas() {
    return this.paginar('/coverages', coberturaSchema);
  }

  /**
   * Diagnóstico: SOLO los NOMBRES de los campos de una colección. Nunca los valores.
   * La ruta está limitada a estas tres: no sirve para consultar cualquier cosa
   * (por ejemplo /mikrotiks, que trae contraseñas, no compila).
   */
  async camposDe(ruta: '/nodes' | '/contracts' | '/clients'): Promise<string[]> {
    const datos = await this.get(ruta, paginaSchema(z.record(z.string(), z.unknown())), {
      page: '1',
      per_page: '5',
    });
    const filas = datos.data as Record<string, unknown>[];
    return [...new Set(filas.flatMap((f) => Object.keys(f)))].sort();
  }

  /** Diagnóstico: todos los contratos, solo con campos sin datos personales. */
  listarContratosParaDiagnostico() {
    return this.paginar('/contracts', contratoDiagnosticoSchema);
  }
    listarClientesParaDiagnostico() {
    return this.paginar('/clients', clienteDiagnosticoSchema);
  }
} // ← aquí termina la clase: todo método va ANTES de esta llave