// archivo: frontend/src/sesion/SesionProvider.tsx
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cerrarSesion, iniciarSesion, obtenerUsuarioActual } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { SesionContext, type EstadoSesion } from './contexto'

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<EstadoSesion>({ estado: 'cargando' })

  // Al abrir la app: ¿ya hay una cookie de sesión válida?
  useEffect(() => {
    let activo = true // evita actualizar el estado si el componente ya se desmontó
    obtenerUsuarioActual()
      .then((usuario) => {
        if (activo) setSesion({ estado: 'autenticado', usuario })
      })
      .catch(() => {
        // 401 (sin sesión) o servidor caído: en ambos casos mostramos el login,
        // y el login mostrará el error real cuando intenten entrar
        if (activo) setSesion({ estado: 'anonimo' })
      })
    return () => {
      activo = false
    }
  }, [])

  const entrar = useCallback(async (usuario: string, contrasena: string) => {
    const datos = await iniciarSesion(usuario, contrasena)
    setSesion({ estado: 'autenticado', usuario: datos })
  }, [])

  const salir = useCallback(async () => {
    try {
      await cerrarSesion()
    } catch (error) {
      // 401 = la sesión ya había vencido: para nosotros eso también es "salir"
      if (!(error instanceof ErrorApi && error.estado === 401)) throw error
    }
    setSesion({ estado: 'anonimo' })
  }, [])

  const valor = useMemo(() => ({ sesion, entrar, salir }), [sesion, entrar, salir])

  return <SesionContext value={valor}>{children}</SesionContext>
}