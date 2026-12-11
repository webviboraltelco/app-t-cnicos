// archivo: backend/src/routes/docs.routes.ts
// Swagger UI: la documentación navegable de la API.
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { generarDocumentoOpenApi } from '../docs/openapi.js';
import '../schemas/cajas.schemas.js'; // registra los schemas y rutas de cajas en la documentación
import '../schemas/auth.schemas.js';

export const docsRouter = Router();
const documento = generarDocumentoOpenApi();

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(documento);
});
docsRouter.use('/', swaggerUi.serve, swaggerUi.setup(documento));