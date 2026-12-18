// archivo: backend/src/domain/usuarios.ts
// Reglas de usuarios y contraseñas. Funciones puras: se prueban sin base de datos.
import type { Rol } from '../db/usuarios.repository.js';

export const HORAS_VIGENCIA_CLAVE_TEMPORAL = 72;
export const MIN_CLAVE_TEMPORAL = 8; // la escribe el ADMIN para dictarla: puede ser sencilla
export const MIN_CLAVE_DEFINITIVA = 10; // la escoge la persona y es la que protege su cuenta
export const MAX_CLAVE = 128;

function problemaClave(clave: string, usuario: string, minimo: number, cual: string): string | null {
  if (clave.length < minimo) return `La contraseña ${cual} debe tener al menos ${minimo} caracteres`;
  if (clave.length > MAX_CLAVE) return `La contraseña ${cual} no puede tener más de ${MAX_CLAVE} caracteres`;
  if (clave.trim().toLowerCase() === usuario.trim().toLowerCase()) return 'La contraseña no puede ser igual al usuario';
  return null;
}

/** null = válida; si no, el motivo para mostrar. */
export function problemaClaveTemporal(clave: string, usuario: string): string | null {
  return problemaClave(clave, usuario, MIN_CLAVE_TEMPORAL, 'temporal');
}

export function problemaClaveDefinitiva(clave: string, usuario: string): string | null {
  return problemaClave(clave, usuario, MIN_CLAVE_DEFINITIVA, 'nueva');
}

export function venceClaveTemporal(ahora: Date): Date {
  return new Date(ahora.getTime() + HORAS_VIGENCIA_CLAVE_TEMPORAL * 3_600_000);
}

export function claveTemporalVencida(
  u: { debeCambiarClave: boolean; claveTemporalVenceEn: Date | null },
  ahora: Date,
): boolean {
  if (!u.debeCambiarClave) return false;
  return u.claveTemporalVenceEn === null || u.claveTemporalVenceEn.getTime() <= ahora.getTime();
}

/**
 * ¿La sesión se creó después del último cambio o restablecimiento de contraseña?
 * El JWT guarda la hora en SEGUNDOS (iat); se compara por segundo para que la sesión
 * creada en el mismo segundo del cambio (la del propio cambio) siga siendo válida.
 */
export function sesionVigente(emitidaEnSegundos: number, validasDesde: Date): boolean {
  return emitidaEnSegundos >= Math.floor(validasDesde.getTime() / 1000);
}

/**
 * Reglas al editar a alguien: nadie se desactiva ni se cambia el rol a sí mismo,
 * y nunca quedan cero ADMIN activos. null = permitido.
 */
export function problemaCambioUsuario(p: {
  actorId: number;
  objetivo: { id: number; rol: Rol; activo: boolean };
  cambios: { rol?: Rol; activo?: boolean };
  adminsActivos: number;
}): string | null {
  const esElMismo = p.actorId === p.objetivo.id;
  if (esElMismo && p.cambios.activo === false) return 'No puedes desactivarte a ti mismo';
  if (esElMismo && p.cambios.rol !== undefined && p.cambios.rol !== p.objetivo.rol) {
    return 'No puedes cambiar tu propio rol';
  }

  const dejaDeSerAdminActivo =
    p.objetivo.rol === 'ADMIN' &&
    p.objetivo.activo &&
    ((p.cambios.rol !== undefined && p.cambios.rol !== 'ADMIN') || p.cambios.activo === false);
  if (dejaDeSerAdminActivo && p.adminsActivos <= 1) return 'Debe quedar al menos un administrador activo';

  return null;
}