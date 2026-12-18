// archivo: backend/src/controllers/auth.controller.ts
import type { Request, Response } from 'express';
import { z } from 'zod';
import { permisosDe } from '../auth/permisos.js';
import { NOMBRE_COOKIE, crearTokenSesion, opcionesCookie } from '../auth/sesion.js';
import { obtenerPool } from '../db/pool.js';
import { iniciarSesion } from '../services/auth.service.js';
import { HttpError } from '../utils/httpError.js';

export const loginSchema = z.object({
  usuario: z.string().trim().min(1).max(30),
  contrasena: z.string().min(1).max(200),
});

export async function loginController(req: Request, res: Response) {
  const datos = loginSchema.safeParse(req.body);
  if (!datos.success) throw new HttpError(400, 'Escribe usuario y contraseña');

  const resultado = await iniciarSesion(obtenerPool(), datos.data.usuario, datos.data.contrasena);
  // Mismo mensaje si el usuario no existe o la contraseña está mal: no damos pistas
  if (resultado.tipo === 'INVALIDO') throw new HttpError(401, 'Usuario o contraseña incorrectos');
  if (resultado.tipo === 'TEMPORAL_VENCIDA') {
    throw new HttpError(403, 'Tu contraseña temporal venció. Pide al administrador que la restablezca.');
  }

  const { usuario } = resultado;
  res.cookie(NOMBRE_COOKIE, await crearTokenSesion(usuario), opcionesCookie);
  // Los permisos se calculan en cada respuesta desde la tabla: si la tabla cambia, aplica de inmediato
  res.json({ usuario, permisos: permisosDe(usuario.rol) });
}

export function logoutController(_req: Request, res: Response) {
  const { maxAge: _maxAge, ...sinDuracion } = opcionesCookie;
  res.clearCookie(NOMBRE_COOKIE, sinDuracion);
  res.status(204).end();
}

export function yoController(req: Request, res: Response) {
  if (req.autenticado?.tipo !== 'usuario') throw new HttpError(400, 'Esta ruta es solo para personas con sesión');
  const { usuario } = req.autenticado;
  res.json({ usuario, permisos: permisosDe(usuario.rol) });
}