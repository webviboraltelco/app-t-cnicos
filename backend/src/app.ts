// archivo: backend/src/app.ts
import express from 'express';
import helmet from 'helmet';
import { isProduction } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFound } from './middlewares/notFound.js';
import { cajasRouter } from './routes/cajas.routes.js';
import { docsRouter } from './routes/docs.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { requiereToken } from './middlewares/requiereToken.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);

    // API interna: todo lo que cuelga de /api/interna exige el token
  app.use('/api/interna', requiereToken);
  app.use('/api/interna/cajas', cajasRouter);

  // La documentación interna solo existe en desarrollo
  if (!isProduction) app.use('/docs', docsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}