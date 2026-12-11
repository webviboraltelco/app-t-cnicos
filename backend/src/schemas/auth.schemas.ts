// archivo: backend/src/schemas/auth.schemas.ts
// Documentación del login en Swagger. La validación del body vive en el controlador (loginSchema).
import { z } from 'zod';
import { registro, sesionCookie } from '../docs/openapi.js';
import { loginSchema } from '../controllers/auth.controller.js';

const usuarioPublicoSchema = registro.register(
  'UsuarioPublico',
  z.object({
    id: z.number().int().openapi({ example: 1 }),
    usuario: z.string().openapi({ example: 'sebastian' }),
    nombre: z.string().openapi({ example: 'Sebastián' }),
    rol: z.enum(['TECNICO', 'ADMIN']),
  }),
);
const respuestaUsuario = z.object({ usuario: usuarioPublicoSchema });
const errorAuth = z.object({ error: z.string() });

registro.registerPath({
  method: 'post',
  path: '/api/auth/login',
  tags: ['Sesión'],
  summary: 'Iniciar sesión (deja la cookie "sesion" en el navegador)',
  request: {
    body: {
      content: {
       'application/json': {
          schema: loginSchema,
          example: { usuario: 'sebastian', contrasena: '********' },
        },
      },
    },
  },
  responses: {
    200: { description: 'Sesión iniciada', content: { 'application/json': { schema: respuestaUsuario } } },
    401: { description: 'Usuario o contraseña incorrectos', content: { 'application/json': { schema: errorAuth } } },
    429: { description: 'Demasiados intentos fallidos', content: { 'application/json': { schema: errorAuth } } },
  },
});

registro.registerPath({
  method: 'post',
  path: '/api/auth/logout',
  tags: ['Sesión'],
  summary: 'Cerrar sesión (borra la cookie)',
  responses: { 204: { description: 'Sesión cerrada' } },
});

registro.registerPath({
  method: 'get',
  path: '/api/auth/yo',
  tags: ['Sesión'],
  summary: '¿Quién soy? Devuelve el usuario de la sesión actual',
  security: [{ [sesionCookie.name]: [] }],
  responses: {
    200: { description: 'Usuario actual', content: { 'application/json': { schema: respuestaUsuario } } },
    401: { description: 'No hay sesión', content: { 'application/json': { schema: errorAuth } } },
  },
});