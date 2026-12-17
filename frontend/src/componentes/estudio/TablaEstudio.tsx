// archivo: frontend/src/componentes/estudio/TablaEstudio.tsx
import type { ContratoEstudio, ListaEstudio, Umbrales } from '../../api/estudio'
import { calidadDe, fechaCorta, formatearDbm } from '../../dominio/estudio'
import './TablaEstudio.css'

type Props = {
  lista: ListaEstudio
  filas: ContratoEstudio[]
  umbrales: Umbrales
  minimoRevisiones: number
  dias: number
  seleccionado: string | null
  onSeleccionar: (contrato: string) => void
}

export function TablaEstudio({ lista, filas, umbrales, minimoRevisiones, dias, seleccionado, onSeleccionar }: Props) {
  if (filas.length === 0) {
    return (
      <p className="tabla-estudio__vacia">
        {lista === 'pidenMucho'
          ? `Ningún cliente tiene ${minimoRevisiones} o más revisiones en los últimos ${dias} días.`
          : `Ningún cliente con menos de ${minimoRevisiones} revisiones tuvo potencia mala en los últimos ${dias} días.`}
      </p>
    )
  }

  return (
    <div className="tabla-estudio">
      <table>
        <thead>
          <tr>
            <th>Contrato</th>
            <th className="tabla-estudio__num">Revisiones</th>
            <th>Última revisión</th>
            <th className="tabla-estudio__num">Peor potencia</th>
            <th className="tabla-estudio__num">Días mala</th>
            <th className="tabla-estudio__num">Días regular</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const activo = f.contrato === seleccionado
            const calidad = f.minimaDbm === null ? 'sin-dato' : calidadDe(f.minimaDbm, umbrales)
            return (
              <tr key={f.contrato} className={activo ? 'tabla-estudio__fila tabla-estudio__fila--activa' : 'tabla-estudio__fila'}>
                <td>
                  <button
                    type="button"
                    className="tabla-estudio__contrato"
                    onClick={() => onSeleccionar(f.contrato)}
                    aria-current={activo ? 'true' : undefined}
                  >
                    {f.contrato}
                  </button>
                </td>
                <td className="tabla-estudio__num">
                  {f.revisiones}
                  {f.puedeHaberMas && <span title="La API solo trae 10 atenciones: puede haber más">+</span>}
                </td>
                <td>{f.ultimaRevision ? fechaCorta(f.ultimaRevision, true) : '—'}</td>
                <td className="tabla-estudio__num">
                  <span className={`calidad calidad--${calidad}`}>{formatearDbm(f.minimaDbm)}</span>
                </td>
                <td className="tabla-estudio__num">{f.diasMala}</td>
                <td className="tabla-estudio__num">{f.diasRegular}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}