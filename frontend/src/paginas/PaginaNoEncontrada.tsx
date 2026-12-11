// archivo: frontend/src/paginas/PaginaNoEncontrada.tsx
import { Link } from 'react-router'

export function PaginaNoEncontrada() {
  return (
    <section style={{ display: 'grid', gap: 8 }}>
      <h1 style={{ margin: 0, fontSize: 20 }}>Página no encontrada</h1>
      <p style={{ margin: 0 }}>La dirección no existe o el enlace está mal copiado.</p>
      <Link to="/">Volver al mapa</Link>
    </section>
  )
}