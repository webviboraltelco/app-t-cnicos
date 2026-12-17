// archivo: frontend/src/componentes/estudio/GraficaPotencia.tsx
// Potencia por día: bandas buena/regular/mala, peor lectura del día, rango y marcas de revisión.
import type { PotenciaDia, Umbrales } from '../../api/estudio'
import { calidadDe, diasDeVentana, fechaCorta, formatearDbm } from '../../dominio/estudio'
import './GraficaPotencia.css'

const ANCHO = 640
const ALTO = 240
const M = { izq: 40, der: 10, arr: 24, aba: 30 } // márgenes
const Y_MAX = -14 // arriba (mejor)
const Y_MIN = -34 // abajo (peor); lo que pase de aquí se dibuja en el borde
const MARCAS_Y = [-16, -20, -24, -28, -32]

type Props = {
  desde: string
  hasta: string
  potencia: PotenciaDia[]
  fechasRevision: string[]
  umbrales: Umbrales
}

export function GraficaPotencia({ desde, hasta, potencia, fechasRevision, umbrales }: Props) {
  const dias = diasDeVentana(desde, hasta)
  const porFecha = new Map(potencia.map((p) => [p.fecha, p]))
  const indiceDe = new Map(dias.map((fecha, i) => [fecha, i]))

  const anchoUtil = ANCHO - M.izq - M.der
  const altoUtil = ALTO - M.arr - M.aba
  const paso = anchoUtil / dias.length
  const x = (i: number) => M.izq + (i + 0.5) * paso
  const y = (dbm: number) => {
    const v = Math.min(Y_MAX, Math.max(Y_MIN, dbm))
    return M.arr + ((Y_MAX - v) / (Y_MAX - Y_MIN)) * altoUtil
  }

  // Revisiones dentro de la ventana, en orden; si hay dos el mismo día, la segunda etiqueta va más abajo
  const revisiones = fechasRevision
    .flatMap((fecha) => {
      const i = indiceDe.get(fecha)
      return i === undefined ? [] : [{ fecha, i }]
    })
    .sort((a, b) => a.i - b.i)
  const vecesPorDia = new Map<number, number>()

  const diasConLectura = potencia.filter((p) => p.minimaDbm !== null).length

  return (
    <figure className="grafica">
      <svg
        className="grafica__svg"
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        aria-label={`Potencia diaria del ${fechaCorta(desde)} al ${fechaCorta(hasta)}: ${diasConLectura} días con lectura y ${revisiones.length} revisiones`}
      >
        {/* Bandas de calidad */}
        <rect className="grafica__banda grafica__banda--buena" x={M.izq} y={y(Y_MAX)} width={anchoUtil} height={y(umbrales.buenaDbm) - y(Y_MAX)} />
        <rect className="grafica__banda grafica__banda--regular" x={M.izq} y={y(umbrales.buenaDbm)} width={anchoUtil} height={y(umbrales.malaDbm) - y(umbrales.buenaDbm)} />
        <rect className="grafica__banda grafica__banda--mala" x={M.izq} y={y(umbrales.malaDbm)} width={anchoUtil} height={y(Y_MIN) - y(umbrales.malaDbm)} />

        {/* Eje Y */}
        {MARCAS_Y.map((dbm) => (
          <g key={dbm}>
            <line className="grafica__guia" x1={M.izq} x2={ANCHO - M.der} y1={y(dbm)} y2={y(dbm)} />
            <text className="grafica__eje" x={M.izq - 6} y={y(dbm)} textAnchor="end" dominantBaseline="middle">
              {dbm}
            </text>
          </g>
        ))}

        {/* Eje X: una fecha cada 5 días y la última */}
        {dias.map((fecha, i) =>
          i % 5 === 0 || i === dias.length - 1 ? (
            <text key={fecha} className="grafica__eje" x={x(i)} y={ALTO - 6} textAnchor="middle">
              {fechaCorta(fecha)}
            </text>
          ) : null,
        )}

        {/* Revisiones */}
        {revisiones.map(({ fecha, i }, n) => {
          const veces = vecesPorDia.get(i) ?? 0
          vecesPorDia.set(i, veces + 1)
          return (
            <g key={`${fecha}-${n}`}>
              <line className="grafica__revision" x1={x(i)} x2={x(i)} y1={M.arr} y2={ALTO - M.aba} />
              <text className="grafica__etiqueta-revision" x={x(i)} y={M.arr - 8 + veces * 11} textAnchor="middle">
                R{n + 1}
              </text>
            </g>
          )
        })}

        {/* Un punto por día: la PEOR lectura (la que define "día malo") y la línea del rango del día */}
        {dias.map((fecha, i) => {
          const p = porFecha.get(fecha)
          if (!p) return null
          const caidas = p.los + p.sinEnergia + p.offline
          return (
            <g key={fecha}>
              <title>
                {`${fechaCorta(fecha)}: peor ${formatearDbm(p.minimaDbm)}, promedio ${formatearDbm(p.promedioDbm)} · ` +
                  `${p.malas} malas, ${p.regulares} regulares, ${p.buenas} buenas` +
                  (caidas > 0 ? ` · ${caidas} lecturas caída (LOS/sin energía/offline)` : '')}
              </title>
              {p.minimaDbm !== null && p.maximaDbm !== null && (
                <line className="grafica__rango" x1={x(i)} x2={x(i)} y1={y(p.maximaDbm)} y2={y(p.minimaDbm)} />
              )}
              {p.minimaDbm !== null && (
                <circle className={`grafica__punto grafica__punto--${calidadDe(p.minimaDbm, umbrales)}`} cx={x(i)} cy={y(p.minimaDbm)} r={4} />
              )}
              {caidas > 0 && <rect className="grafica__caida" x={x(i) - 3} y={ALTO - M.aba + 3} width={6} height={6} />}
            </g>
          )
        })}
      </svg>
      <figcaption className="grafica__leyenda">
        <span className="grafica__clave grafica__clave--buena">Buena</span>
        <span className="grafica__clave grafica__clave--regular">Regular</span>
        <span className="grafica__clave grafica__clave--mala">Mala</span>
        <span>● peor lectura del día · | rango · ■ caída · R = revisión</span>
      </figcaption>
    </figure>
  )
}