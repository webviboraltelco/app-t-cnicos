// archivo: backend/src/schemas/estudio.schemas.ts
// Forma de lo que ENTRA y SALE de la API del estudio. Solo ADMIN (VER_ESTUDIO).
import { z } from 'zod';
import { registro, sesionCookie } from '../docs/openapi.js';

// ===== Entrada =====
export const estudioQuerySchema = z.strictObject({
  dias: z.coerce
    .number()
    .int()
    .min(7)
    .max(90)
    .default(30)
    .openapi({ description: 'Ventana en días (hoy cuenta como día 1)', example: 30 }),
  minimoRevisiones: z.coerce
    .number()
    .int()
    .min(2)
    .max(10)
    .default(3)
    .openapi({ description: 'Revisiones para entrar a "piden mucho"', example: 3 }),
});

export const detalleQuerySchema = estudioQuerySchema.pick({ dias: true });

export const contratoParamsSchema = z.object({
  contrato: z
    .string()
    .regex(/^\d{1,8}$/, 'El contrato son de 1 a 8 dígitos')
    .openapi({ description: 'Número de contrato sin prefijo', example: '33926' }),
});

// ===== Salida =====
const ventanaSchema = z.object({
  desde: z.string().openapi({ example: '2026-11-18' }),
  hasta: z.string().openapi({ example: '2026-12-17' }),
  dias: z.number().int().openapi({ example: 30 }),
});
const umbralesSchema = z.object({
  buenaDbm: z.number().openapi({ description: 'Mejor que esto = buena', example: -24 }),
  malaDbm: z.number().openapi({ description: 'Esto o peor = mala', example: -28 }),
});

const contratoEstudioSchema = registro.register(
  'ContratoEstudio',
  z.object({
    contrato: z.string().openapi({ example: '33926' }),
    revisiones: z.number().int().openapi({ example: 3 }),
    puedeHaberMas: z.boolean().openapi({ description: 'true = "10+": la API solo trae 10 atenciones' }),
    ultimaRevision: z.string().nullable().openapi({ example: '2026-12-15' }),
    totalAtenciones: z.number().int(),
    atencionMasAntigua: z.string().nullable(),
    minimaDbm: z.number().nullable().openapi({ description: 'Peor lectura de la ventana', example: -29.4 }),
    promedioDbm: z.number().nullable().openapi({ example: -26.1 }),
    diasMala: z.number().int().openapi({ description: 'Días con al menos una lectura mala', example: 12 }),
    diasRegular: z.number().int(),
    diasConPotencia: z.number().int(),
  }),
);

export const estudioSchema = registro.register(
  'Estudio',
  z.object({
    ventana: ventanaSchema,
    minimoRevisiones: z.number().int().openapi({ example: 3 }),
    cobertura: z.object({
      contratosConsultados: z.number().int().openapi({ example: 50 }),
      contratosEnSmartOlt: z.number().int().openapi({ example: 1435 }),
      ultimaConsulta: z.string().nullable().openapi({ description: 'Fecha ISO (UTC)' }),
      potenciaDesde: z.string().nullable().openapi({ description: 'Primer día con historial de potencia', example: '2026-12-16' }),
    }),
    pidenMucho: z.array(contratoEstudioSchema),
    preventivo: z.array(contratoEstudioSchema),
  }),
);

const potenciaDiaSchema = z.object({
  fecha: z.string().openapi({ example: '2026-12-16' }),
  minimaDbm: z.number().nullable(),
  maximaDbm: z.number().nullable(),
  promedioDbm: z.number().nullable(),
  buenas: z.number().int(),
  regulares: z.number().int(),
  malas: z.number().int(),
  los: z.number().int(),
  sinEnergia: z.number().int(),
  offline: z.number().int(),
  sinDato: z.number().int(),
});

const atencionEstudioSchema = z.object({
  idAtencion: z.number().int(),
  tipo: z.string().openapi({ example: 'N° 69709 - REVISION TV DIGITAL' }),
  esRevision: z.boolean(),
  cuenta: z.boolean().openapi({ description: 'Es revisión y su estado está en la lista blanca' }),
  estado: z.string().openapi({ example: 'DESCARGADA' }),
  fechaRegistro: z.string().openapi({ example: '2026-12-15' }),
  motivo: z.string().nullable(),
  observacion: z.string().nullable().openapi({ description: 'Completa (puede tener teléfonos). Solo ADMIN.' }),
});

export const detalleContratoSchema = registro.register(
  'DetalleContratoEstudio',
  z.object({
    contrato: z.string(),
    ventana: ventanaSchema,
    potenciaDiaria: z.array(potenciaDiaSchema),
    atenciones: z.array(atencionEstudioSchema),
  }),
);

// ===== Documentación =====
// Solo sesión de usuario: el token de sistema NO tiene VER_ESTUDIO
const seguridad = [{ [sesionCookie.name]: [] }];
const errores = {
  400: { description: 'Parámetros inválidos' },
  401: { description: 'Sin sesión' },
  403: { description: 'Sin permiso VER_ESTUDIO (solo ADMIN)' },
};

registro.registerPath({
  method: 'get',
  path: '/api/interna/estudio',
  tags: ['Estudio'],
  summary: 'Las dos listas del estudio: piden mucho y preventivo',
  security: seguridad,
  request: { query: estudioQuerySchema },
  responses: {
    200: { description: 'Estudio', content: { 'application/json': { schema: estudioSchema } } },
    ...errores,
  },
});

registro.registerPath({
  method: 'get',
  path: '/api/interna/estudio/contratos/{contrato}',
  tags: ['Estudio'],
  summary: 'Detalle de un contrato: potencia día a día y atenciones con observaciones',
  security: seguridad,
  request: { params: contratoParamsSchema, query: detalleQuerySchema },
  responses: {
    200: { description: 'Detalle', content: { 'application/json': { schema: detalleContratoSchema } } },
    404: { description: 'El contrato no tiene datos en el estudio' },
    ...errores,
  },
});