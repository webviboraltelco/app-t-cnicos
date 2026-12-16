// archivo: frontend/src/api/auth.ts
import { pedirApi } from './cliente'

export const ROLES = ['TECNICO', 'ADMIN'] as const
export type Rol = (typeof ROLES)[number]

/**
 * Nombres de los permisos. QUIÉN tiene cada uno lo decide SOLO el backend (auth/permisos.ts):
 * el frontend nunca calcula permisos, solo usa la lista que le devuelve /api/auth/yo.
 */
export type Permiso = 'VER_MAPA' | 'VERIFICAR_CAJA' | 'VER_ESTUDIO'

/** Lo que el backend devuelve del usuario (sin contraseña ni hash, nunca). */
export type Usuario = {
  id: number
  usuario: string
  nombre: string
  rol: Rol
}

export type Sesion = {
  usuario: Usuario
  permisos: Permiso[]
}

export function obtenerSesionActual(): Promise<Sesion> {
  return pedirApi<Sesion>('/auth/yo')
}

export function iniciarSesion(usuario: string, contrasena: string): Promise<Sesion> {
  return pedirApi<Sesion>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ usuario, contrasena }),
  })
}

export async function cerrarSesion(): Promise<void> {
  await pedirApi<void>('/auth/logout', { method: 'POST' })
}