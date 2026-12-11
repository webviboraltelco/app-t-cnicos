// archivo: frontend/src/utils/formato.ts
const formatoNumero = new Intl.NumberFormat('es-CO')

export function formatearNumero(valor: number): string {
  return formatoNumero.format(valor)
}