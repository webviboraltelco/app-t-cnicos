// archivo: frontend/src/paginas/PaginaMapa.tsx
import { useCallback, useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorApi } from '../api/cliente'
import { Indicadores } from '../componentes/Indicadores'
import { MapaCajas } from '../componentes/MapaCajas'
import { useCajas } from '../consultas/useCajas'
import { calcularIndicadores } from '../dominio/indicadores'
import './PaginaMapa.css'

/** "3" → 3; "abc", "-1" o "3.5" → null. La URL la puede escribir cualquiera: se valida. */
function leerId(texto: string | undefined): number | null {
  if (texto === undefined || !/^\d+$/.test(texto)) return null
  const numero = Number(texto)
  return Number.isSafeInteger(numero) ? numero : null
}

export function PaginaMapa() {
  const { id } = useParams()
  const navegar = useNavigate()
  const { data, isPending, isError, error, refetch, isFetching } = useCajas()

  const idSeleccionada = leerId(id)
  const cajaSeleccionada = data?.cajas.find((c) => c.id === idSeleccionada) ?? null
  const indicadores = useMemo(() => (data ? calcularIndicadores(data.cajas) : null), [data])

  const seleccionar = useCallback((idCaja: number) => navegar(`/cajas/${idCaja}`), [navegar])

  return (
    <div className="pagina-mapa">
      {isPending && <p role="status">Cargando cajas…</p>}

      {isError && (
        <div role="alert" className="pagina-mapa__error">
          <span>{error instanceof ErrorApi ? error.message : 'No se pudieron cargar las cajas.'}</span>
          <button type="button" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? 'Reintentando…' : 'Reintentar'}
          </button>
        </div>
      )}

      {indicadores && indicadores.totalCajas === 0 && (
        <p>Todavía no hay cajas sincronizadas. Revisa que el worker esté corriendo.</p>
      )}

      {indicadores && indicadores.totalCajas > 0 && <Indicadores datos={indicadores} />}

      {data && (
        <div className="pagina-mapa__cuerpo">
          <MapaCajas cajas={data.cajas} idSeleccionada={idSeleccionada} alSeleccionar={seleccionar} />

          <aside className="pagina-mapa__panel" aria-label="Caja seleccionada">
            {cajaSeleccionada ? (
              <>
                <h2 className="pagina-mapa__titulo">{cajaSeleccionada.nombre}</h2>
                <p className="pagina-mapa__dato">
                  {cajaSeleccionada.estado} · {cajaSeleccionada.numeroPuertos ?? 'sin capacidad'} puertos ·{' '}
                  {cajaSeleccionada.vendibles} vendibles
                </p>
                <p className="pagina-mapa__nota">La ficha con los puertos llega en el paso 4.</p>
                <Link to="/">Cerrar</Link>
              </>
            ) : id !== undefined ? (
              <>
                <p className="pagina-mapa__dato">No encontramos esa caja. Revisa el enlace.</p>
                <Link to="/">Ver todas las cajas</Link>
              </>
            ) : (
              <p className="pagina-mapa__nota">Selecciona una caja en el mapa para ver sus puertos.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}