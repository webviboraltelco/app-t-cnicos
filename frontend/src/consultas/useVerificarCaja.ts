// archivo: frontend/src/consultas/useVerificarCaja.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { verificarCaja } from '../api/cajas'
import { CLAVE_CAJAS } from './useCajas'

/** Si el servidor contestó "en proceso", volvemos a pedir los datos después de este tiempo. */
const REFRESCO_SI_EN_PROCESO_MS = 15_000

export function useVerificarCaja() {
  const clienteConsultas = useQueryClient()

  return useMutation({
    mutationFn: verificarCaja,
    onSuccess: (resultado) => {
      // ['cajas'] es el comienzo de TODAS las claves de cajas: refresca la lista y cada ficha
      void clienteConsultas.invalidateQueries({ queryKey: CLAVE_CAJAS })

      if (resultado.estado === 'EN_PROCESO') {
        setTimeout(() => void clienteConsultas.invalidateQueries({ queryKey: CLAVE_CAJAS }), REFRESCO_SI_EN_PROCESO_MS)
      }
    },
  })
}