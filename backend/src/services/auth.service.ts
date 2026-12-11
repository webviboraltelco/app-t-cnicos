// archivo: backend/src/services/auth.service.ts
// Iniciar sesión: comprobar usuario y contraseña sin dar pistas a un atacante.
import type pg from 'pg';
import { buscarPorUsuario, registrarIngreso, type Rol } from '../db/usuarios.repository.js';
import { crearHuella, verificarContrasena } from '../utils/contrasenas.js';

/** Lo que se puede mostrar del usuario (nunca la huella de la contraseña). */
export interface UsuarioPublico {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
}

// Huella de una contraseña inventada, calculada una sola vez (ver comentario abajo)
let huellaFalsa: Promise<string> | null = null;

export async function iniciarSesion(pool: pg.Pool, usuario: string, contrasena: string): Promise<UsuarioPublico | null> {
  const encontrado = await buscarPorUsuario(pool, usuario);

  // Si el usuario no existe, IGUAL calculamos una huella (contra una falsa).
  // Así la respuesta tarda lo mismo exista o no, y nadie puede averiguar qué usuarios existen midiendo el tiempo.
  huellaFalsa ??= crearHuella('no-es-una-contrasena-real');
  const valida = await verificarContrasena(contrasena, encontrado?.contrasenaHash ?? (await huellaFalsa));

  if (!encontrado || !valida || !encontrado.activo) return null;

  await registrarIngreso(pool, encontrado.id);
  return { id: encontrado.id, usuario: encontrado.usuario, nombre: encontrado.nombre, rol: encontrado.rol };
}