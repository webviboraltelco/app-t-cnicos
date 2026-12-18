// archivo: backend/src/auth/sesion.ts
// Crea y verifica la "credencial firmada" (JWT) que viaja en la cookie de sesión.
import { SignJWT, jwtVerify } from 'jose';
import type { CookieOptions } from 'express';
import { env, isProduction } from '../config/env.js';
import type { Rol } from '../db/usuarios.repository.js';

export const NOMBRE_COOKIE = 'sesion';
export const DURACION_SESION_HORAS = 8;

function secreto(): Uint8Array {
  if (!env.JWT_SECRETO) throw new Error('Falta JWT_SECRETO en .env');
  return new TextEncoder().encode(env.JWT_SECRETO);
}

/** La cookie: invisible para JavaScript, solo para nuestro sitio, y solo por HTTPS en producción. */
export const opcionesCookie: CookieOptions = {
  httpOnly: true,                // JavaScript del navegador NO puede leerla (protege contra robo por XSS)
  sameSite: 'strict',            // no viaja en peticiones que vengan de otros sitios (protege contra CSRF)
  secure: isProduction,          // en producción, solo por HTTPS
  path: '/',
  maxAge: DURACION_SESION_HORAS * 3_600_000,
};

export async function crearTokenSesion(usuario: { id: number; rol: Rol }): Promise<string> {
  return new SignJWT({ rol: usuario.rol })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(usuario.id)) // "sub" = a quién pertenece la sesión
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_HORAS}h`)
    .sign(secreto());
}

/** Si el token es auténtico y no ha vencido: el id y CUÁNDO se creó (en segundos); si no, null. */
export async function leerTokenSesion(token: string): Promise<{ id: number; emitidaEn: number } | null> {
  try {
    const { payload } = await jwtVerify(token, secreto(), { algorithms: ['HS256'] });
    const id = Number(payload.sub);
    const emitidaEn = payload.iat; // lo pone setIssuedAt() al crear el token
    if (!Number.isInteger(id) || id <= 0 || typeof emitidaEn !== 'number') return null;
    return { id, emitidaEn };
  } catch {
    return null; // firma falsa, alterado o vencido: da igual, no es una sesión válida
  }
}