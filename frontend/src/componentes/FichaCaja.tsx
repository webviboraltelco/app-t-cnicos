// archivo: frontend/src/componentes/FichaCaja.tsx
import { Link } from 'react-router'
import { ErrorApi } from '../api/cliente'
import { usePuertosCaja } from '../consultas/usePuertosCaja'
import {
  ESTADOS_EN_LEYENDA,
  claseEstado,
  etiquetaEstado,
  urlComoLlegar,
  verificacionMasAntigua,
} from '../dominio/puertos'
import { haceCuanto } from '../utils/formato'
import './FichaCaja.css'
import { BotonVerificar } from './BotonVerificar'

export function FichaCaja({ idCaja }: { idCaja: number }) {
  const { data, isPending, isError, error, refetch, isFetching } = usePuertosCaja(idCaja)

  if (isPending) {
    return (
      <p role="status" className="ficha__nota">
        Cargando puertos…
      </p>
    )
  }

  // Falló y no hay datos anteriores que mostrar
  if (!data) {
    return (
      <div role="alert" className="ficha__error">
        <p>{error instanceof ErrorApi ? error.message : 'No se pudieron cargar los puertos.'}</p>
        <button type="button" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Reintentando…' : 'Reintentar'}
        </button>
      </div>
    )
  }

  const { caja, problemaCaja, puertos } = data
  const verificado = verificacionMasAntigua(puertos)

  return (
    <div className="ficha">
      {/* Opción B: falló un refresco, pero seguimos mostrando los últimos datos buenos */}
      {isError && (
        <p role="alert" className="ficha__aviso">
          No se pudo actualizar. Estás viendo los últimos datos guardados.
        </p>
      )}

      <div className="ficha__encabezado">
        <div>
          <h2 className="ficha__titulo">{caja.nombre}</h2>
          <p className="ficha__subtitulo">
            {caja.numeroPuertos ?? 'Sin capacidad'} puertos{caja.zona ? ` · ${caja.zona}` : ''}
          </p>
        </div>
        <span className={`ficha__estado ficha__estado--${caja.estado.toLowerCase()}`}>{caja.estado}</span>
      </div>

      {problemaCaja && (
        <p role="note" className="ficha__problema">
          {problemaCaja}
        </p>
      )}

      {caja.estado === 'PLANEADA' && (
        <p className="ficha__nota">Caja planeada: sus puertos no se ofrecen hasta que se marque como INSTALADA.</p>
      )}

      {/* Cuadrícula de puertos */}
      <ul className="ficha__puertos" aria-label="Puertos de la caja">
        {puertos.map((p) => (
          <li
            key={p.numero}
            className={`ficha__puerto ${claseEstado(p.estado)}`}
            aria-label={`Puerto ${p.numero}: ${etiquetaEstado(p.estado)}`}
          >
            {p.numero}
          </li>
        ))}
      </ul>

      <ul className="ficha__leyenda" aria-label="Significado de los colores">
        {ESTADOS_EN_LEYENDA.map((estado) => (
          <li key={estado}>
            <span className={`ficha__muestra ${claseEstado(estado)}`} aria-hidden="true" />
            {etiquetaEstado(estado)}
          </li>
        ))}
      </ul>

      {/* Lista detallada por puerto */}
      <ul className="ficha__lista">
        {puertos.map((p) => (
          <li key={p.numero} className="ficha__fila">
            <div className="ficha__fila-principal">
              <span>
                <strong>P{p.numero}</strong> · {p.contratos.length > 0 ? p.contratos.join(', ') : 'sin contrato'}
              </span>
              <span className={`ficha__etiqueta ${claseEstado(p.estado)}`}>{etiquetaEstado(p.estado)}</span>
            </div>
            <p className="ficha__motivo">{p.motivo}</p>
          </li>
        ))}
      </ul>

      <p className="ficha__nota">
        {verificado ? `Contratos verificados ${haceCuanto(verificado)}` : 'No hay contratos que verificar en esta caja.'}
      </p>

      <div className="ficha__acciones">
        <BotonVerificar idCaja={caja.id} />
        {caja.lat !== null && caja.lon !== null && (
          <a
            className="ficha__boton ficha__boton--secundario"
            href={urlComoLlegar(caja.lat, caja.lon)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Cómo llegar
          </a>
        )}
        <Link to="/" className="ficha__boton ficha__boton--secundario">
          Cerrar
        </Link>
      </div>
    </div>
  )
}