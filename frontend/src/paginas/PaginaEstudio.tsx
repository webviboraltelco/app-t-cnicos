// archivo: frontend/src/paginas/PaginaEstudio.tsx
// Estudio de revisiones y potencia. Solo ADMIN (la ruta va dentro de RequierePermiso VER_ESTUDIO,
// y el backend responde 403 a cualquiera que no lo sea).
import { useNavigate, useParams, useSearchParams } from 'react-router'
import type { ListaEstudio } from '../api/estudio'
import { DetalleContrato } from '../componentes/estudio/DetalleContrato'
import { TablaEstudio } from '../componentes/estudio/TablaEstudio'
import { useEstudio } from '../consultas/useEstudio'
import { diasDeVentana, fechaCorta } from '../dominio/estudio'
import './PaginaEstudio.css'

const formatoHora = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
})

/** Solo números de 1 a 8 dígitos: cualquier otra cosa en la URL se ignora. */
function leerContrato(valor: string | undefined): string | null {
  return valor && /^\d{1,8}$/.test(valor) ? valor : null
}

export function PaginaEstudio() {
  // Los hooks van SIEMPRE antes de cualquier return
  const { contrato } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const estudio = useEstudio()

  const seleccionado = leerContrato(contrato)
  const lista: ListaEstudio = params.get('lista') === 'preventivo' ? 'preventivo' : 'pidenMucho'
  const busqueda = `?lista=${lista}`

  if (estudio.isPending) return <p className="estudio__estado">Cargando el estudio…</p>
  if (estudio.isError) return <p className="estudio__estado estudio__estado--error">{estudio.error.message}</p>

  const d = estudio.data
  const { cobertura, ventana } = d
  const historialCorto = cobertura.potenciaDesde !== null && cobertura.potenciaDesde > ventana.desde
  const diasConHistorial = cobertura.potenciaDesde ? diasDeVentana(cobertura.potenciaDesde, ventana.hasta).length : 0

  const pestana = (valor: ListaEstudio, texto: string, cantidad: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={lista === valor}
      className={lista === valor ? 'estudio__pestana estudio__pestana--activa' : 'estudio__pestana'}
      onClick={() => navigate({ pathname: '/estudio', search: `?lista=${valor}` })}
    >
      {texto} <span className="estudio__cantidad">{cantidad}</span>
    </button>
  )

  return (
    <section className="estudio">
      <header className="estudio__cabecera">
        <h1 className="estudio__titulo">Estudio de revisiones y potencia</h1>
        <p className="estudio__cobertura">
          {cobertura.contratosConsultados.toLocaleString('es-CO')} de {cobertura.contratosEnSmartOlt.toLocaleString('es-CO')}{' '}
          contratos consultados en Scordsoft
          {cobertura.ultimaConsulta && <> · último barrido: {formatoHora.format(new Date(cobertura.ultimaConsulta))}</>}
          {' '}· ventana: {fechaCorta(ventana.desde)} a {fechaCorta(ventana.hasta)}
        </p>
        {historialCorto && cobertura.potenciaDesde && (
          <p className="estudio__aviso" role="note">
            El historial de potencia empezó el {fechaCorta(cobertura.potenciaDesde, true)}: hay {diasConHistorial} de{' '}
            {ventana.dias} días medidos. Una revisión anterior a esa fecha no tiene potencia para comparar.
          </p>
        )}
      </header>

      <div className="estudio__pestanas" role="tablist" aria-label="Listas del estudio">
        {pestana('pidenMucho', `Piden mucho (${d.minimoRevisiones}+ revisiones)`, d.pidenMucho.length)}
        {pestana('preventivo', 'Preventivo (potencia mala)', d.preventivo.length)}
      </div>

      <div className="estudio__cuerpo">
        <TablaEstudio
          lista={lista}
          filas={d[lista]}
          umbrales={d.umbrales}
          minimoRevisiones={d.minimoRevisiones}
          dias={ventana.dias}
          seleccionado={seleccionado}
          onSeleccionar={(c) => navigate({ pathname: `/estudio/${c}`, search: busqueda })}
        />
        {seleccionado ? (
          // key: al cambiar de contrato, el detalle arranca limpio
          <DetalleContrato
            key={seleccionado}
            contrato={seleccionado}
            onCerrar={() => navigate({ pathname: '/estudio', search: busqueda })}
          />
        ) : (
          <aside className="estudio__sin-seleccion">Selecciona un contrato para ver su potencia y sus atenciones.</aside>
        )}
      </div>
    </section>
  )
}