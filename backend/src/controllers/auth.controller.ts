// archivo: backend/src/controllers/auth.controller.ts
import type { Request, Response } from 'express';
import { z } from 'zod';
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

  const usuario = await iniciarSesion(obtenerPool(), datos.data.usuario, datos.data.contrasena);
  // Mismo mensaje si el usuario no existe o la contraseña está mal: no damos pistas
  if (!usuario) throw new HttpError(401, 'Usuario o contraseña incorrectos');

  res.cookie(NOMBRE_COOKIE, await crearTokenSesion(usuario), opcionesCookie);
  res.json({ usuario });
}

export function logoutController(_req: Request, res: Response) {
  const { maxAge: _maxAge, ...sinDuracion } = opcionesCookie;
  res.clearCookie(NOMBRE_COOKIE, sinDuracion);
  res.status(204).end();
}

export function yoController(req: Request, res: Response) {
  if (req.autenticado?.tipo !== 'usuario') throw new HttpError(400, 'Esta ruta es solo para personas con sesión');
  res.json({ usuario: req.autenticado.usuario });
}