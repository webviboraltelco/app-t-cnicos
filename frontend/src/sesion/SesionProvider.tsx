// archivo: frontend/src/sesion/SesionProvider.tsx
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cerrarSesion, iniciarSesion, obtenerUsuarioActual } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { SesionContext, type EstadoSesion } from './contexto'
import { useQueryClient } from '@tanstack/react-query'

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<EstadoSesion>({ estado: 'cargando' })
  const clienteConsultas = useQueryClient()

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
      if (!(error instanceof ErrorApi && error.estado === 401)) throw error
    }
    clienteConsultas.clear() // borra de memoria todos los datos del usuario anterior
    setSesion({ estado: 'anonimo' })
  }, [clienteConsultas])

  const valor = useMemo(() => ({ sesion, entrar, salir }), [sesion, entrar, salir])

  return <SesionContext value={valor}>{children}</SesionContext>
}