// archivo: frontend/src/componentes/Encabezado.tsx
import { useState } from 'react'
import { Link } from 'react-router'
import type { Usuario } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { useSesion } from '../sesion/useSesion'
import { Logo } from './Logo'
import './Encabezado.css'

export function Encabezado({ usuario }: { usuario: Usuario }) {
  const { salir } = useSesion()
  const [error, setError] = useState<string | null>(null)
  const [saliendo, setSaliendo] = useState(false)

  async function manejarSalir() {
    setError(null)
    setSaliendo(true)
    try {
      await salir()
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo cerrar la sesión. Intenta de nuevo.')
      setSaliendo(false)
    }
  }

  return (
    <header className="encabezado">
      <Link to="/" className="encabezado__marca">
        <Logo alto={36} />
        <span className="encabezado__titulo">Plataforma técnica</span>
      </Link>

      <div className="encabezado__usuario">
        <span>
          {usuario.nombre} · <strong>{usuario.rol}</strong>
        </span>
        <button type="button" className="encabezado__salir" onClick={manejarSalir} disabled={saliendo}>
          {saliendo ? 'Saliendo…' : 'Salir'}
        </button>
      </div>

      {error && (
        <p className="encabezado__error" role="alert">
          {error}
        </p>
      )}
    </header>
  )
}