// archivo: backend/src/auth/permisos.ts
// QUIÉN puede hacer QUÉ. Una sola tabla para toda la API: nunca "if (rol === 'ADMIN')" regado por el código.
import type { Rol } from '../db/usuarios.repository.js';

/** Quién pide: una persona con su rol, o un sistema con el token interno. */
export type Quien = Rol | 'SISTEMA';

export const PERMISOS = {
  /** Mapa, lista de cajas y ficha con puertos */
  VER_MAPA: ['TECNICO', 'ADMIN', 'SISTEMA'],
  /** Botón "Verificar ahora" */
  VERIFICAR_CAJA: ['TECNICO', 'ADMIN', 'SISTEMA'],
  /** Estudio de revisiones y potencia: tiene observaciones e historial de clientes */
  VER_ESTUDIO: ['ADMIN'],
} as const satisfies Record<string, readonly Quien[]>;

export type Permiso = keyof typeof PERMISOS;

export function tienePermiso(quien: Quien, permiso: Permiso): boolean {
  const permitidos: readonly Quien[] = PERMISOS[permiso];
  return permitidos.includes(quien);
}

/** Todos los permisos de alguien. Lo usará /api/auth/yo para decirle al frontend qué mostrar. */
export function permisosDe(quien: Quien): Permiso[] {
  return (Object.keys(PERMISOS) as Permiso[]).filter((permiso) => tienePermiso(quien, permiso));
}