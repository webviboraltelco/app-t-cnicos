// archivo: frontend/src/api/auth.ts
import { pedirApi } from './cliente'

export const ROLES = ['TECNICO', 'ADMIN'] as const
export type Rol = (typeof ROLES)[number]

/** Lo que el backend devuelve del usuario (sin contraseña ni hash, nunca). */
export type Usuario = {
  id: number
  usuario: string
  nombre: string
  rol: Rol
}

type RespuestaUsuario = { usuario: Usuario }

export async function obtenerUsuarioActual(): Promise<Usuario> {
  const { usuario } = await pedirApi<RespuestaUsuario>('/auth/yo')
  return usuario
}

export async function iniciarSesion(usuario: string, contrasena: string): Promise<Usuario> {
  const respuesta = await pedirApi<RespuestaUsuario>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ usuario, contrasena }),
  })
  return respuesta.usuario
}

export async function cerrarSesion(): Promise<void> {
  await pedirApi<void>('/auth/logout', { method: 'POST' })
}