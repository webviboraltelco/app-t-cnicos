// archivo: frontend/src/componentes/Encabezado.tsx
import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import type { Usuario } from '../api/auth'
import { ErrorApi } from '../api/cliente'
import { usePermiso } from '../sesion/usePermiso'
import { useSesion } from '../sesion/useSesion'
import { Logo } from './Logo'
import './Encabezado.css'

export function Encabezado({ usuario }: { usuario: Usuario }) {
  const { salir } = useSesion()
  const puedeVerEstudio = usePermiso('VER_ESTUDIO')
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

  // NavLink sabe si su ruta es la actual y nos deja darle otro estilo
  const claseEnlace = ({ isActive }: { isActive: boolean }) =>
    isActive ? 'encabezado__enlace encabezado__enlace--activo' : 'encabezado__enlace'

  return (
    <header className="encabezado">
      <div className="encabezado__izquierda">
        <Link to="/" className="encabezado__marca">
          <Logo alto={36} />
          <span className="encabezado__titulo">Plataforma técnica</span>
        </Link>

        <nav className="encabezado__menu" aria-label="Secciones">
          <NavLink to="/" end className={claseEnlace}>
            Mapa
          </NavLink>
          {puedeVerEstudio && (
            <NavLink to="/estudio" className={claseEnlace}>
              Estudio de revisiones
            </NavLink>
          )}
        </nav>
      </div>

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