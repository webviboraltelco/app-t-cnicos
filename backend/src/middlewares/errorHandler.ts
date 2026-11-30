// archivo: backend/src/middlewares/errorHandler.ts
import type { NextFunction, Request, Response } from 'express';
import { isProduction } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { logger } from '../utils/logger.js';

// Express reconoce un middleware de errores porque recibe 4 parámetros.
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  logger.error({ err, method: req.method, url: req.originalUrl }, 'Error no controlado');

  res.status(500).json({
    error: 'Error interno del servidor',
    ...(isProduction ? {} : { detalle: err instanceof Error ? err.message : String(err) }),
  });
}