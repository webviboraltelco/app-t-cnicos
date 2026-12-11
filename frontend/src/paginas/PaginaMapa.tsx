// archivo: frontend/src/paginas/PaginaMapa.tsx  (TEMPORAL: en el paso 3 va el mapa real)
import { Link, useParams } from 'react-router'

export function PaginaMapa() {
  const { id } = useParams() // en /cajas/3 → id = "3"

  return (
    <section style={{ display: 'grid', gap: 8 }}>
      <h1 style={{ margin: 0, fontSize: 20 }}>Mapa de cajas</h1>
      <p style={{ margin: 0 }}>{id ? `Caja seleccionada: ${id}` : 'Ninguna caja seleccionada.'}</p>
      <Link to="/cajas/3">Ver betania (prueba)</Link>
    </section>
  )
}