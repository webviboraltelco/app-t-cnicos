// archivo: backend/src/schemas/cajas.schemas.ts
// Forma de lo que ENTRA y SALE de la API de cajas. Sirven para validar y para la documentación.
import { z } from 'zod';
import { registro, sesionCookie, tokenInterno } from '../docs/openapi.js';

const ESTADOS_PUERTO = ['LIBRE', 'OCUPADO', 'SUSPENDIDO', 'RECUPERABLE', 'POR_CORREGIR', 'SIN_VERIFICAR'] as const;

// ===== Entrada =====
export const cajaIdParamsSchema = z.object({
  id: z.coerce.number().int().positive().openapi({ description: 'Id de la caja en SmartOLT', example: 3 }),
});

// ===== Salida =====
export const cajaResumenSchema = registro.register(
  'CajaResumen',
  z.object({
    id: z.number().int().openapi({ example: 3 }),
    nombre: z.string().openapi({ example: 'betania' }),
    estado: z.enum(['PLANEADA', 'INSTALADA']).openapi({ example: 'INSTALADA' }),
    zona: z.string().nullable().openapi({ example: 'La Campina' }),
    lat: z.number().nullable().openapi({ description: 'null = sin coordenadas válidas', example: 6.0805 }),
    lon: z.number().nullable().openapi({ example: -75.3349 }),
    numeroPuertos: z.number().int().nullable().openapi({ example: 8 }),
    libres: z.number().int().openapi({ example: 4 }),
    vendibles: z.number().int().openapi({ description: 'Libres que se pueden ofrecer (0 si la caja está PLANEADA)', example: 4 }),
  }),
);

export const cajasListaSchema = registro.register(
  'CajasLista',
  z.object({
    total: z.number().int().openapi({ example: 1 }),
    cajas: z.array(cajaResumenSchema),
  }),
);

export const puertoSchema = registro.register(
  'Puerto',
  z.object({
    numero: z.number().int().openapi({ example: 1 }),
    estado: z.enum(ESTADOS_PUERTO),
    motivo: z.string().openapi({ example: 'Los 3 sistemas coinciden' }),
    contratos: z.array(z.string()).openapi({ example: ['33926'] }),
    verificadoEn: z.string().nullable().openapi({ description: 'Fecha ISO del dato más viejo usado', example: '2026-12-10T17:27:06.397Z' }),
  }),
);

export const cajaPuertosSchema = registro.register(
  'CajaPuertos',
  z.object({
    caja: cajaResumenSchema,
    problemaCaja: z.string().nullable(),
    puertos: z.array(puertoSchema),
  }),
);

export const errorSchema = registro.register('Error', z.object({ error: z.string() }));

// Tipos de TypeScript sacados de los mismos schemas (una sola fuente de verdad)
export type CajaResumen = z.infer<typeof cajaResumenSchema>;
export type CajasLista = z.infer<typeof cajasListaSchema>;
export type CajaPuertos = z.infer<typeof cajaPuertosSchema>;

// ===== Documentación de las rutas =====
registro.registerPath({
  method: 'get',
  path: '/api/interna/cajas',
  tags: ['Cajas'],
  summary: 'Lista de cajas vigentes con su disponibilidad',
  security: [{ [tokenInterno.name]: [] }, { [sesionCookie.name]: [] }],
  responses: {
    200: { description: 'Cajas', content: { 'application/json': { schema: cajasListaSchema } } },
    401: { description: 'Falta el token o es inválido', content: { 'application/json': { schema: errorSchema } } },
  },
});

registro.registerPath({
  method: 'get',
  path: '/api/interna/cajas/{id}/puertos',
  tags: ['Cajas'],
  summary: 'Puertos de una caja con su estado',
  security: [{ [tokenInterno.name]: [] }],
  request: { params: cajaIdParamsSchema },
  responses: {
    200: { description: 'Caja y sus puertos', content: { 'application/json': { schema: cajaPuertosSchema } } },
    400: { description: 'Id inválido', content: { 'application/json': { schema: errorSchema } } },
    401: { description: 'Falta el token o es inválido', content: { 'application/json': { schema: errorSchema } } },
    404: { description: 'La caja no existe', content: { 'application/json': { schema: errorSchema } } },
  },
});