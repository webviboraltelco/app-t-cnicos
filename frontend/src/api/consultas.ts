// archivo: frontend/src/api/consultas.ts
import { QueryClient } from '@tanstack/react-query'
import { ErrorApi } from './cliente'

export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // durante 30 s los datos se consideran frescos: no se vuelven a pedir
      retry: (fallos, error) => {
        // 4xx (401, 404…) no se arregla reintentando; caídas de red o 5xx: 1 reintento
        if (error instanceof ErrorApi && error.estado >= 400 && error.estado < 500) return false
        return fallos < 1
      },
    },
  },
})