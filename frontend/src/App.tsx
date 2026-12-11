// archivo: frontend/src/App.tsx
import { Inicio } from './paginas/Inicio'
import { Login } from './paginas/Login'
import { useSesion } from './sesion/useSesion'

export default function App() {
  const { sesion } = useSesion()

  if (sesion.estado === 'cargando') {
    return (
      <p role="status" style={{ textAlign: 'center', marginTop: 80 }}>
        Cargando…
      </p>
    )
  }

  if (sesion.estado === 'anonimo') return <Login />

  return <Inicio usuario={sesion.usuario} />
}