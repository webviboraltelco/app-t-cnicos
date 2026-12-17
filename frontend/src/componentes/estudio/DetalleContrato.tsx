// archivo: frontend/src/componentes/estudio/DetalleContrato.tsx
// Potencia día a día y atenciones con observaciones. SOLO ADMIN: las observaciones traen teléfonos.
import { ErrorApi } from '../../api/cliente'
import { useDetalleContrato } from '../../consultas/useEstudio'
import { fechaCorta, quitarConsecutivo } from '../../dominio/estudio'
import { GraficaPotencia } from './GraficaPotencia'
import './DetalleContrato.css'

type Props = { contrato: string; onCerrar: () => void }

export function DetalleContrato({ contrato, onCerrar }: Props) {
  const detalle = useDetalleContrato(contrato)

  let cuerpo
  if (detalle.isPending) {
    cuerpo = <p className="detalle-contrato__estado">Cargando…</p>
  } else if (detalle.isError) {
    const noExiste = detalle.error instanceof ErrorApi && detalle.error.estado === 404
    cuerpo = (
      <p className="detalle-contrato__estado detalle-contrato__estado--error">
        {noExiste ? 'Este contrato no tiene datos en el estudio.' : detalle.error.message}
      </p>
    )
  } else {
    const d = detalle.data
    const revisiones = d.atenciones.filter((a) => a.cuenta)
    const enVentana = revisiones.filter((a) => a.fechaRegistro >= d.ventana.desde).length
    cuerpo = (
      <>
        <p className="detalle-contrato__resumen">
          {enVentana} revisiones en los últimos {d.ventana.dias} días · {d.potenciaDiaria.length} días con potencia medida
        </p>
        <GraficaPotencia
          desde={d.ventana.desde}
          hasta={d.ventana.hasta}
          potencia={d.potenciaDiaria}
          fechasRevision={revisiones.map((a) => a.fechaRegistro)}
          umbrales={d.umbrales}
        />
        <h3 className="detalle-contrato__titulo">Atenciones</h3>
        {d.atenciones.length === 0 ? (
          <p className="detalle-contrato__estado">Scordsoft no tiene atenciones para este contrato.</p>
        ) : (
          <ol className="atenciones">
            {d.atenciones.map((a) => (
              <li key={a.idAtencion} className={a.cuenta ? 'atencion atencion--cuenta' : 'atencion'}>
                <div className="atencion__cabecera">
                  <span className="atencion__fecha">{fechaCorta(a.fechaRegistro, true)}</span>
                  <span className="atencion__estado">{a.estado}</span>
                </div>
                <div className="atencion__tipo">{quitarConsecutivo(a.tipo)}</div>
                {a.motivo && <div className="atencion__motivo">{a.motivo.replace(/^-+/, '')}</div>}
                {a.observacion && <p className="atencion__observacion">{a.observacion}</p>}
              </li>
            ))}
          </ol>
        )}
      </>
    )
  }

  return (
    <aside className="detalle-contrato" aria-label={`Detalle del contrato ${contrato}`}>
      <header className="detalle-contrato__cabecera">
        <h2 className="detalle-contrato__nombre">Contrato {contrato}</h2>
        <button type="button" className="detalle-contrato__cerrar" onClick={onCerrar}>
          Cerrar
        </button>
      </header>
      {cuerpo}
    </aside>
  )
}