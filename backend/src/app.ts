// archivo: backend/src/app.ts
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { isProduction } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFound } from './middlewares/notFound.js';
import { authRouter } from './routes/auth.routes.js';
import { cajasRouter } from './routes/cajas.routes.js';
import { docsRouter } from './routes/docs.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { sinCache } from './middlewares/sinCache.js';
import { estudioRouter } from './routes/estudio.routes.js';
import { exigeClaveDefinitiva, requiereAutenticacion } from './middlewares/autenticacion.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', sinCache);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);

  // API interna: sistemas (token fijo) o personas (sesión)
  app.use('/api/interna', requiereAutenticacion, exigeClaveDefinitiva);
  app.use('/api/interna/cajas', cajasRouter);
  app.use('/api/interna/estudio', estudioRouter);

  // La documentación interna solo existe en desarrollo
  if (!isProduction) app.use('/docs', docsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}