// archivo: backend/src/middlewares/permisos.ts
// ¿Puede hacer esto? Va DESPUÉS de requiereAutenticacion. 401 = no sé quién eres · 403 = sé quién eres, pero no puedes.
import type { NextFunction, Request, Response } from 'express';
import { tienePermiso, type Permiso, type Quien } from '../auth/permisos.js';
import { HttpError } from '../utils/httpError.js';
import type { Autenticado } from './autenticacion.js';

export function quienEs(autenticado: Autenticado | undefined): Quien | null {
  if (!autenticado) return null;
  return autenticado.tipo === 'sistema' ? 'SISTEMA' : autenticado.usuario.rol;
}

export function requierePermiso(permiso: Permiso) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const quien = quienEs(req.autenticado);
    if (quien === null) throw new HttpError(401, 'Debes iniciar sesión');
    if (!tienePermiso(quien, permiso)) throw new HttpError(403, 'No tienes permiso para esta acción');
    next();
  };
}