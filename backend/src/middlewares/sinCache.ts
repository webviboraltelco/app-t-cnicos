// archivo: backend/src/middlewares/sinCache.ts
import type { RequestHandler } from 'express';

/**
 * Las respuestas de la API contienen datos privados y cambiantes
 * (sesión, contratos, estado de puertos): el navegador no debe guardarlas.
 */
export const sinCache: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};