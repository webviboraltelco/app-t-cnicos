// archivo: frontend/src/componentes/RequierePermiso.tsx
import type { ReactNode } from 'react'
import type { Permiso } from '../api/auth'
import { PaginaSinAcceso } from '../paginas/PaginaSinAcceso'
import { usePermiso } from '../sesion/usePermiso'

/**
 * Esconde una pantalla a quien no tiene el permiso.
 * OJO: esto es comodidad, NO seguridad. La seguridad real es el 403 del backend.
 */
export function RequierePermiso({ permiso, children }: { permiso: Permiso; children: ReactNode }) {
  return usePermiso(permiso) ? children : <PaginaSinAcceso />
}