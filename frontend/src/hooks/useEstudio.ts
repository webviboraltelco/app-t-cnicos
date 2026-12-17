// archivo: frontend/src/consultas/useEstudio.ts
import { skipToken, useQuery } from '@tanstack/react-query'
import { obtenerDetalleContrato, obtenerEstudio } from '../api/estudio'

// Las atenciones cambian una vez por noche y la potencia cada 10 min: 5 min de "fresco" es suficiente
const CINCO_MINUTOS = 5 * 60_000

export function useEstudio() {
  return useQuery({ queryKey: ['estudio'], queryFn: obtenerEstudio, staleTime: CINCO_MINUTOS })
}

export function useDetalleContrato(contrato: string | null) {
  return useQuery({
    queryKey: ['estudio', 'contratos', contrato],
    // skipToken = "no hay contrato seleccionado: no pidas nada"
    queryFn: contrato === null ? skipToken : () => obtenerDetalleContrato(contrato),
    staleTime: CINCO_MINUTOS,
  })
}