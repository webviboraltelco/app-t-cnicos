// archivo: frontend/src/componentes/Indicador.tsx
import { formatearNumero } from '../utils/formato'
import './Indicador.css'

type Tono = 'normal' | 'positivo' | 'alerta'

type IndicadorProps = {
  titulo: string
  valor: number
  detalle: string
  tono?: Tono
}

export function Indicador({ titulo, valor, detalle, tono = 'normal' }: IndicadorProps) {
  return (
    <div className="indicador">
      <p className="indicador__titulo">{titulo}</p>
      <p className={`indicador__valor indicador__valor--${tono}`}>{formatearNumero(valor)}</p>
      <p className="indicador__detalle">{detalle}</p>
    </div>
  )
}