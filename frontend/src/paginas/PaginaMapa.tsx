// archivo: frontend/src/paginas/PaginaMapa.tsx  (el mapa real llega en el paso 3)
import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorApi } from '../api/cliente'
import { Indicadores } from '../componentes/Indicadores'
import { useCajas } from '../consultas/useCajas'
import { calcularIndicadores } from '../dominio/indicadores'

export function PaginaMapa() {
  const { id } = useParams()
  const { data, isPending, isError, error, refetch, isFetching } = useCajas()

  const indicadores = useMemo(() => (data ? calcularIndicadores(data.cajas) : null), [data])

  return (
    <section style={{ display: 'grid', gap: 16 }}>
      {isPending && <p role="status">Cargando cajas…</p>}

      {/* Si falla un refresco, mostramos el error SIN borrar los últimos datos buenos */}
      {isError && (
        <div role="alert" style={{ display: 'flex', gap: 12, alignItems: 'center', color: 'var(--color-error-texto)' }}>
          <span>{error instanceof ErrorApi ? error.message : 'No se pudieron cargar las cajas.'}</span>
          <button type="button" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? 'Reintentando…' : 'Reintentar'}
          </button>
        </div>
      )}

      {indicadores &&
        (indicadores.totalCajas === 0 ? (
          <p>Todavía no hay cajas sincronizadas. Revisa que el worker esté corriendo.</p>
        ) : (
          <Indicadores datos={indicadores} />
        ))}

      <p style={{ margin: 0 }}>{id ? `Caja seleccionada: ${id}` : 'Ninguna caja seleccionada.'}</p>
      <Link to="/cajas/3">Ver betania (prueba)</Link>
    </section>
  )
}