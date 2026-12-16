// archivo: frontend/src/hooks/useCuentaRegresiva.ts
import { useEffect, useState } from 'react'

/** Cuenta hacia atrás de a 1 segundo. iniciar(40) arranca desde 40. */
export function useCuentaRegresiva() {
  const [restantes, setRestantes] = useState(0)

  useEffect(() => {
    if (restantes <= 0) return
    const temporizador = setTimeout(() => setRestantes((s) => s - 1), 1000)
    return () => clearTimeout(temporizador) // si el componente desaparece, no queda un reloj suelto
  }, [restantes])

  return { restantes, iniciar: setRestantes }
}