// archivo: frontend/src/consultas/usePuertosCaja.ts
import { skipToken, useQuery } from '@tanstack/react-query'
import { obtenerPuertosCaja } from '../api/cajas'

export function usePuertosCaja(id: number | null) {
  return useQuery({
    queryKey: ['cajas', id, 'puertos'],
    // skipToken = "no hay caja seleccionada: no pidas nada"
    queryFn: id === null ? skipToken : () => obtenerPuertosCaja(id),
    refetchInterval: 2 * 60_000,
  })
}