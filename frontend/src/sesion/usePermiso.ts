// archivo: frontend/src/sesion/usePermiso.ts
import type { Permiso } from '../api/auth'
import { useSesion } from './useSesion'

/** ¿El backend le dio este permiso al usuario conectado? */
export function usePermiso(permiso: Permiso): boolean {
  const { sesion } = useSesion()
  return sesion.estado === 'autenticado' && sesion.permisos.includes(permiso)
}