// archivo: frontend/src/componentes/MapaCajas.tsx
import { Map as MapaMapLibre, NavigationControl, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import type { CajaResumen } from '../api/cajas'
import { cajasAGeoJson, limitesDeCajas } from '../dominio/geojson'
import './MapaCajas.css'

// Estilo claro (gris) para que resalten nuestras cajas. Gratis y sin clave API.
const ESTILO_MAPA = 'https://tiles.openfreemap.org/styles/positron'
const CENTRO_INICIAL: [number, number] = [-75.3765, 6.0785] // La Campiña [lon, lat]
const FUENTE = 'cajas'
const CAPAS_CLICABLES = ['cajas-planeadas', 'cajas-instaladas']

// MapLibre dibuja en un canvas y no puede leer variables CSS:
// estos colores son los mismos de tokens.css
const COLOR_PRIMARIO = '#0C447C'
const COLOR_PLANEADA = '#8A887F'
const COLOR_SELECCION = '#EF9F27'

type MapaCajasProps = {
  cajas: readonly CajaResumen[]
  idSeleccionada: number | null
  alSeleccionar: (id: number) => void
}

export function MapaCajas({ cajas, idSeleccionada, alSeleccionar }: MapaCajasProps) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapaMapLibre | null>(null)
  const encuadrado = useRef(false)
  const [listo, setListo] = useState(false)

  // Refs con el último valor: los eventos del mapa se registran UNA vez
  // y así siempre leen la versión más reciente sin recrear el mapa
  const alSeleccionarRef = useRef(alSeleccionar)
  const cajasRef = useRef(cajas)
  useEffect(() => {
    alSeleccionarRef.current = alSeleccionar
    cajasRef.current = cajas
  }, [alSeleccionar, cajas])

  // 1. Crear el mapa una sola vez
  useEffect(() => {
    if (!contenedor.current) return

   const instancia = new MapaMapLibre({
      container: contenedor.current,
      style: ESTILO_MAPA,
      center: CENTRO_INICIAL,
      zoom: 15,
      attributionControl: { compact: true }, // los créditos de OpenStreetMap son obligatorios
    })
    instancia.addControl(new NavigationControl({ showCompass: false }), 'top-right')
        instancia.on('error', (evento) => {
      console.error('[MapaCajas]', evento.error)
    })

    instancia.on('load', () => {
      instancia.addSource(FUENTE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })

      instancia.addLayer({
        id: 'cajas-planeadas',
        type: 'circle',
        source: FUENTE,
        filter: ['==', ['get', 'estado'], 'PLANEADA'],
        paint: {
          'circle-radius': 7,
          'circle-color': '#FFFFFF',
          'circle-stroke-color': COLOR_PLANEADA,
          'circle-stroke-width': 2,
        },
      })

      instancia.addLayer({
        id: 'cajas-instaladas',
        type: 'circle',
        source: FUENTE,
        filter: ['==', ['get', 'estado'], 'INSTALADA'],
        paint: {
          'circle-radius': 15,
          'circle-color': COLOR_PRIMARIO,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        },
      })

      // El número de puertos vendibles dentro del círculo azul
      instancia.addLayer({
        id: 'cajas-vendibles',
        type: 'symbol',
        source: FUENTE,
        filter: ['==', ['get', 'estado'], 'INSTALADA'],
        layout: {
          'text-field': ['to-string', ['get', 'vendibles']],
          'text-font': ['Noto Sans Bold'],
          'text-size': 13,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': '#FFFFFF' },
      })

      // Anillo naranja alrededor de la caja seleccionada (al inicio no coincide con ninguna)
      instancia.addLayer({
        id: 'caja-seleccionada',
        type: 'circle',
        source: FUENTE,
        filter: ['==', ['get', 'id'], -1],
        paint: {
          'circle-radius': 21,
          'circle-color': 'rgba(0, 0, 0, 0)',
          'circle-stroke-color': COLOR_SELECCION,
          'circle-stroke-width': 3,
        },
      })

      setListo(true)
    })

    for (const capa of CAPAS_CLICABLES) {
      instancia.on('click', capa, (evento: MapLayerMouseEvent) => {
        const id = evento.features?.[0]?.properties?.id
        if (typeof id === 'number') alSeleccionarRef.current(id)
      })
      instancia.on('mouseenter', capa, () => {
        instancia.getCanvas().style.cursor = 'pointer'
      })
      instancia.on('mouseleave', capa, () => {
        instancia.getCanvas().style.cursor = ''
      })
    }

    mapa.current = instancia

    return () => {
      instancia.remove() // libera memoria y la tarjeta de video
      mapa.current = null
      encuadrado.current = false
      setListo(false)
    }
  }, [])

  // 2. Cada vez que llegan datos nuevos: actualizar la capa (sin recrear el mapa)
  useEffect(() => {
    const instancia = mapa.current
    if (!listo || !instancia) return

    instancia.getSource<GeoJSONSource>(FUENTE)?.setData(cajasAGeoJson(cajas))

    // Solo la primera vez: encuadrar para que se vean todas las cajas
    if (!encuadrado.current) {
      const limites = limitesDeCajas(cajas)
      if (limites) instancia.fitBounds(limites, { padding: 48, maxZoom: 17, duration: 0 })
      encuadrado.current = true
    }
  }, [cajas, listo])

  // 3. Cuando cambia la caja seleccionada: anillo naranja y centrar en ella
  useEffect(() => {
    const instancia = mapa.current
    if (!listo || !instancia) return

    instancia.setFilter('caja-seleccionada', ['==', ['get', 'id'], idSeleccionada ?? -1])

    const caja = cajasRef.current.find((c) => c.id === idSeleccionada)
    if (caja && caja.lat !== null && caja.lon !== null) {
      instancia.easeTo({ center: [caja.lon, caja.lat], duration: 600 })
    }
  }, [idSeleccionada, listo])

  return (
    <div className="mapa-cajas">
      <div ref={contenedor} className="mapa-cajas__lienzo" role="region" aria-label="Mapa de cajas NAP" />
      <Leyenda />
    </div>
  )
}

function Leyenda() {
  return (
    <div className="mapa-cajas__leyenda">
      <span className="mapa-cajas__item">
        <span className="mapa-cajas__muestra mapa-cajas__muestra--instalada">4</span>
        Instalada · número = puertos vendibles
      </span>
      <span className="mapa-cajas__item">
        <span className="mapa-cajas__muestra mapa-cajas__muestra--planeada" />
        Planeada (no se ofrece)
      </span>
      <span className="mapa-cajas__item">
        <span className="mapa-cajas__muestra mapa-cajas__muestra--seleccionada" />
        Caja seleccionada
      </span>
    </div>
  )
}