// archivo: frontend/src/paginas/Inicio.tsx
import { useState } from 'react'
import type { Usuario } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { Logo } from '../componentes/Logo'
import { useSesion } from '../sesion/useSesion'

export function Inicio({ usuario }: { usuario: Usuario }) {
  const { salir } = useSesion()
  const [error, setError] = useState<string | null>(null)

  async function manejarSalir() {
    setError(null)
    try {
      await salir()
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo cerrar la sesión. Intenta de nuevo.')
    }
  }

  return (
    <main style={{ maxWidth: 480, margin: '80px auto', padding: 24, display: 'grid', gap: 12 }}>
      <Logo alto={48} />
      <h1 style={{ margin: 0 }}>Hola, {usuario.nombre}</h1>
      <p style={{ margin: 0, color: 'var(--color-suave)' }}>Rol: {usuario.rol}</p>
      <button onClick={manejarSalir} style={{ height: 40, width: 120 }}>
        Salir
      </button>
      {error && <p role="alert">{error}</p>}
    </main>
  )
}