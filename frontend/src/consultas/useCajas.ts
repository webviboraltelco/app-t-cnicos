// archivo: frontend/src/consultas/useCajas.ts
import { useQuery } from '@tanstack/react-query'
import { obtenerCajas } from '../api/cajas'

export const CLAVE_CAJAS = ['cajas'] as const

export function useCajas() {
  return useQuery({
    queryKey: CLAVE_CAJAS,
    queryFn: obtenerCajas,
    refetchInterval: 2 * 60_000, // cada 2 min (solo con la pestaña visible)
  })
}