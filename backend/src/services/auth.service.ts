// archivo: backend/src/services/auth.service.ts
// Iniciar sesión: comprobar usuario y contraseña sin dar pistas a un atacante.
import type pg from 'pg';
import { buscarPorUsuario, registrarIngreso, type Rol, type Usuario } from '../db/usuarios.repository.js';
import { claveTemporalVencida } from '../domain/usuarios.js';
import { crearHuella, verificarContrasena } from '../utils/contrasenas.js';

/** Lo que se puede mostrar del usuario (nunca la huella de la contraseña). */
export interface UsuarioPublico {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  /** true = tiene contraseña temporal: el frontend lo lleva a "Cambia tu contraseña" */
  debeCambiarClave: boolean;
}

export const aUsuarioPublico = (u: Usuario): UsuarioPublico => ({
  id: u.id,
  usuario: u.usuario,
  nombre: u.nombre,
  rol: u.rol,
  debeCambiarClave: u.debeCambiarClave,
});

export type ResultadoIngreso =
  | { tipo: 'OK'; usuario: UsuarioPublico }
  | { tipo: 'INVALIDO' }
  | { tipo: 'TEMPORAL_VENCIDA' };

// Huella de una contraseña inventada, calculada una sola vez (ver comentario abajo)
let huellaFalsa: Promise<string> | null = null;

export async function iniciarSesion(
  pool: pg.Pool,
  usuario: string,
  contrasena: string,
  ahora: Date = new Date(),
): Promise<ResultadoIngreso> {
  const encontrado = await buscarPorUsuario(pool, usuario);

  // Si el usuario no existe, IGUAL calculamos una huella (contra una falsa).
  // Así la respuesta tarda lo mismo exista o no, y nadie puede averiguar qué usuarios existen midiendo el tiempo.
  huellaFalsa ??= crearHuella('no-es-una-contrasena-real');
  const valida = await verificarContrasena(contrasena, encontrado?.contrasenaHash ?? (await huellaFalsa));

  if (!encontrado || !valida || !encontrado.activo) return { tipo: 'INVALIDO' };

  // Solo DESPUÉS de comprobar la contraseña se dice que venció: así no se revela nada a quien no la sabe
  if (claveTemporalVencida(encontrado, ahora)) return { tipo: 'TEMPORAL_VENCIDA' };

  await registrarIngreso(pool, encontrado.id);
  return { tipo: 'OK', usuario: aUsuarioPublico(encontrado) };
}