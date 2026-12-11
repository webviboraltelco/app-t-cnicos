// archivo: frontend/src/paginas/Login.tsx
import { useState, type FormEvent } from 'react'
import { ErrorApi } from '../api/cliente'
import { Logo } from '../componentes/Logo'
import { useSesion } from '../sesion/useSesion'
import './Login.css'

export function Login() {
  const { entrar } = useSesion()
  const [usuario, setUsuario] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault() // evita que el navegador recargue la página al enviar
    if (enviando) return // evita doble clic = doble intento (y gastar el límite de 10)

    setError(null)
    setEnviando(true)
    try {
      await entrar(usuario.trim(), contrasena)
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'Ocurrió un error inesperado.')
      setContrasena('') // por seguridad, la contraseña fallida no se queda escrita
    } finally {
      setEnviando(false)
    }
  }

  const incompleto = usuario.trim() === '' || contrasena === ''

  return (
    <div className="login">
      <form className="login__tarjeta" onSubmit={manejarEnvio}>
        <Logo alto={56} />

        <div>
          <h1 className="login__titulo">Iniciar sesión</h1>
          <p className="login__subtitulo">Plataforma técnica · uso exclusivo del equipo técnico.</p>
        </div>

        <div className="login__campo">
          <label htmlFor="usuario">Usuario</label>
          <input
            id="usuario"
            name="usuario"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={30}
            required
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
          />
        </div>

        <div className="login__campo">
          <label htmlFor="contrasena">Contraseña</label>
          <input
            id="contrasena"
            name="contrasena"
            type="password"
            autoComplete="current-password"
            maxLength={200}
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </div>

        {error && (
          <p className="login__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="login__boton" disabled={enviando || incompleto}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <p className="login__ayuda">¿Olvidaste la contraseña? Pídele al administrador que la restablezca.</p>
      </form>
    </div>
  )
}