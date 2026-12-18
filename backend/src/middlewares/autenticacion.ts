// archivo: backend/src/middlewares/autenticacion.ts
// ¿Quién hace la petición? Un SISTEMA (token fijo) o una PERSONA (cookie de sesión). Si ninguno → 401.
// Qué puede hacer cada uno lo decide requierePermiso (middlewares/permisos.ts).
import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { NOMBRE_COOKIE, leerTokenSesion } from '../auth/sesion.js';
import { obtenerPool } from '../db/pool.js';
import { buscarPorId } from '../db/usuarios.repository.js';
import { sesionVigente } from '../domain/usuarios.js';
import { aUsuarioPublico, type UsuarioPublico } from '../services/auth.service.js';
import { HttpError } from '../utils/httpError.js';

export type Autenticado = { tipo: 'sistema' } | { tipo: 'usuario'; usuario: UsuarioPublico };

// Le enseñamos a TypeScript que `req.autenticado` existe
declare global {
  namespace Express {
    interface Request {
      autenticado?: Autenticado;
    }
  }
}

const huella = (texto: string) => createHash('sha256').update(texto).digest();

function esTokenDeSistema(req: Request): boolean | null {
  const cabecera = req.headers.authorization;
  if (!cabecera) return null; // no intentó usar token
  const [tipo, token] = cabecera.split(' ');
  if (tipo !== 'Bearer' || !token || !env.API_TOKEN_INTERNO) return false;
  return timingSafeEqual(huella(token), huella(env.API_TOKEN_INTERNO));
}

export async function requiereAutenticacion(req: Request, _res: Response, next: NextFunction) {
  // 1. ¿Es un sistema con el token fijo?
  const sistema = esTokenDeSistema(req);
  if (sistema === true) {
    req.autenticado = { tipo: 'sistema' };
    return next();
  }
  if (sistema === false) throw new HttpError(401, 'Token inválido');

  // 2. ¿Es una persona con sesión?
  const token: unknown = req.cookies?.[NOMBRE_COOKIE];
  const sesion = typeof token === 'string' ? await leerTokenSesion(token) : null;
  if (sesion === null) throw new HttpError(401, 'Debes iniciar sesión');

  // Se consulta la base en cada petición: si el admin desactiva a alguien, pierde el acceso de inmediato
  const usuario = await buscarPorId(obtenerPool(), sesion.id);
  if (!usuario || !usuario.activo) throw new HttpError(401, 'La sesión ya no es válida');

  // Si la contraseña cambió DESPUÉS de crear esta sesión (ej. celular robado + restablecer), se rechaza
  if (!sesionVigente(sesion.emitidaEn, usuario.sesionesValidasDesde)) {
    throw new HttpError(401, 'Tu sesión se cerró porque cambió la contraseña. Vuelve a entrar.');
  }

  req.autenticado = { tipo: 'usuario', usuario: aUsuarioPublico(usuario) };
  next();
}

/**
 * Con contraseña TEMPORAL solo se puede cambiarla: todo /api/interna queda bloqueado.
 * Va DESPUÉS de requiereAutenticacion. /api/auth/yo y /api/auth/cambiar-clave no pasan por aquí.
 */
export function exigeClaveDefinitiva(req: Request, _res: Response, next: NextFunction) {
  if (req.autenticado?.tipo === 'usuario' && req.autenticado.usuario.debeCambiarClave) {
    throw new HttpError(403, 'Debes cambiar tu contraseña temporal antes de continuar');
  }
  next();
}