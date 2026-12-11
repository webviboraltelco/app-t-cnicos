// archivo: frontend/src/App.tsx
import { useState } from 'react'
import { Logo } from './componentes/Logo'

type Resultado = { estado: number; mensaje: string }

function describirEstado(estado: number): string {
  if (estado === 200) return 'Conectado y con sesión activa.'
  if (estado === 401) return 'Conectado. No hay sesión (es lo esperado si no has iniciado sesión).'
  return 'El backend no respondió bien. Revisa que esté corriendo en el puerto 4000.'
}

export default function App() {
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [cargando, setCargando] = useState(false)

  async function probarConexion() {
    setCargando(true)
    try {
      const respuesta = await fetch('/api/auth/yo')
      setResultado({ estado: respuesta.status, mensaje: describirEstado(respuesta.status) })
    } catch {
      setResultado({ estado: 0, mensaje: 'No hubo respuesta del servidor de desarrollo.' })
    } finally {
      setCargando(false)
    }
  }

  return (
    <main style={{ maxWidth: 480, margin: '80px auto', padding: 24, display: 'grid', gap: 16 }}>
      <Logo alto={48} />
      <h1 style={{ margin: 0, fontSize: 22 }}>Plataforma técnica</h1>
      <button
        onClick={probarConexion}
        disabled={cargando}
        style={{
          height: 44,
          border: 0,
          borderRadius: 'var(--radio-control)',
          background: 'var(--color-primario)',
          color: '#fff',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {cargando ? 'Probando…' : 'Probar conexión con el backend'}
      </button>
      {resultado && (
        <p role="status" style={{ margin: 0 }}>
          <strong>{resultado.estado}</strong> · {resultado.mensaje}
        </p>
      )}
    </main>
  )
}