// archivo: frontend/src/componentes/Indicadores.tsx
import type { Indicadores as DatosIndicadores } from '../dominio/indicadores'
import { Indicador } from './Indicador'
import './Indicadores.css'

export function Indicadores({ datos }: { datos: DatosIndicadores }) {
  return (
    <section className="indicadores" aria-label="Resumen de cajas">
      <Indicador
        titulo="Cajas"
        valor={datos.totalCajas}
        detalle={`${datos.instaladas} instaladas · ${datos.planeadas} planeadas`}
      />
      <Indicador
        titulo="Puertos vendibles"
        valor={datos.puertosVendibles}
        detalle="solo en cajas instaladas"
        tono="positivo"
      />
      <Indicador
        titulo="Capacidad futura"
        valor={datos.capacidadFutura}
        detalle="puertos libres en cajas planeadas"
      />
      <Indicador
        titulo="Sin ubicación"
        valor={datos.sinUbicacion}
        detalle="no aparecen en el mapa"
        tono={datos.sinUbicacion > 0 ? 'alerta' : 'normal'}
      />
    </section>
  )
}