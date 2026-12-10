// archivo: backend/src/middlewares/requiereToken.ts
// Protege la API interna: solo pasa quien envía el token correcto en "Authorization: Bearer <token>".
import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/** Huella SHA-256: deja los dos textos del mismo largo para poder compararlos en tiempo constante. */
const huella = (texto: string) => createHash('sha256').update(texto).digest();

export function requiereToken(req: Request, _res: Response, next: NextFunction) {
  // Si no hay token configurado, NADIE entra (falla cerrada, nunca abierta)
  if (!env.API_TOKEN_INTERNO) {
    throw new HttpError(503, 'La API interna no tiene token configurado (API_TOKEN_INTERNO)');
  }

  const cabecera = req.headers.authorization ?? '';
  const [tipo, token] = cabecera.split(' ');
  if (tipo !== 'Bearer' || !token) {
    throw new HttpError(401, 'Falta el token: envía la cabecera Authorization: Bearer <token>');
  }

  // timingSafeEqual tarda lo mismo acierte o no: no da pistas a quien intenta adivinar
  if (!timingSafeEqual(huella(token), huella(env.API_TOKEN_INTERNO))) {
    throw new HttpError(401, 'Token inválido');
  }

  next();
}