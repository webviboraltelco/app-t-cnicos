// archivo: frontend/src/sesion/contexto.ts
import { createContext } from 'react'
import type { Permiso, Usuario } from '../api/auth'

export type EstadoSesion =
  | { estado: 'cargando' }
  | { estado: 'anonimo' }
  | { estado: 'autenticado'; usuario: Usuario; permisos: Permiso[] }

export type ValorSesion = {
  sesion: EstadoSesion
  entrar: (usuario: string, contrasena: string) => Promise<void>
  salir: () => Promise<void>
}

export const SesionContext = createContext<ValorSesion | null>(null)