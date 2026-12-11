// archivo: backend/src/docs/openapi.ts
// Registro central de la documentación OpenAPI. Los schemas zod se registran aquí y Swagger los muestra.
import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

// Agrega el método .openapi() a los schemas de zod (descripciones y ejemplos para la documentación)
extendZodWithOpenApi(z);

export const registro = new OpenAPIRegistry();


// Le dice a Swagger que la API usa un token "Bearer" (aparece el botón Authorize)
export const tokenInterno = registro.registerComponent('securitySchemes', 'tokenInterno', {
  type: 'http',
  scheme: 'bearer',
  description: 'Token de la API interna (variable API_TOKEN_INTERNO)',
});

/** Arma el documento OpenAPI completo a partir de todo lo registrado. */
export function generarDocumentoOpenApi() {
  return new OpenApiGeneratorV31(registro.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Plataforma técnica Viboral – API interna',
      version: '0.1.0',
      description: 'Cajas NAP, puertos y su disponibilidad. Solo lectura. Uso interno del equipo técnico.',
    },
    servers: [{ url: '/' }],
  });
}

// La cookie de sesión (Swagger la envía sola después de hacer login desde /docs)
export const sesionCookie = registro.registerComponent('securitySchemes', 'sesion', {
  type: 'apiKey',
  in: 'cookie',
  name: 'sesion',
  description: 'Cookie httpOnly que entrega POST /api/auth/login',
});