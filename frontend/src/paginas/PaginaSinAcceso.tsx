// archivo: frontend/src/paginas/PaginaSinAcceso.tsx
import { Link } from 'react-router'

export function PaginaSinAcceso() {
  return (
    <section style={{ display: 'grid', gap: 8 }}>
      <h1 style={{ margin: 0, fontSize: 20 }}>No tienes acceso a esta sección</h1>
      <p style={{ margin: 0 }}>Si crees que lo necesitas, pídeselo al administrador.</p>
      <Link to="/">Volver al mapa</Link>
    </section>
  )
}