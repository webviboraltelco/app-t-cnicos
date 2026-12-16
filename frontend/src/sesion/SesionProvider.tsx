// archivo: frontend/src/sesion/SesionProvider.tsx
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cerrarSesion, iniciarSesion, obtenerSesionActual } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { SesionContext, type EstadoSesion } from './contexto'

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<EstadoSesion>({ estado: 'cargando' })
  const clienteConsultas = useQueryClient()

  // Al abrir la app: ¿ya hay una cookie de sesión válida?
  useEffect(() => {
    let activo = true
    obtenerSesionActual()
      .then(({ usuario, permisos }) => {
        if (activo) setSesion({ estado: 'autenticado', usuario, permisos })
      })
      .catch(() => {
        if (activo) setSesion({ estado: 'anonimo' })
      })
    return () => {
      activo = false
    }
  }, [])

  const entrar = useCallback(async (usuario: string, contrasena: string) => {
    const datos = await iniciarSesion(usuario, contrasena)
    setSesion({ estado: 'autenticado', usuario: datos.usuario, permisos: datos.permisos })
  }, [])

  const salir = useCallback(async () => {
    try {
      await cerrarSesion()
    } catch (error) {
      // 401 = la sesión ya había vencido: para nosotros eso también es "salir"
      if (!(error instanceof ErrorApi && error.estado === 401)) throw error
    }
    clienteConsultas.clear() // borra de memoria todos los datos del usuario anterior
    setSesion({ estado: 'anonimo' })
  }, [clienteConsultas])

  const valor = useMemo(() => ({ sesion, entrar, salir }), [sesion, entrar, salir])

  return <SesionContext value={valor}>{children}</SesionContext>
}