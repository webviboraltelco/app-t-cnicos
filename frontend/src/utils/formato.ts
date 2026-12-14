// archivo: frontend/src/utils/formato.ts
const formatoNumero = new Intl.NumberFormat('es-CO')
const formatoRelativo = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' })

export function formatearNumero(valor: number): string {
  return formatoNumero.format(valor)
}

/** '2026-12-14T16:00:24Z' → 'hace 5 minutos' / 'hace 2 horas' / 'ayer' */
export function haceCuanto(fechaIso: string, ahora: Date = new Date()): string {
  const segundos = Math.round((Date.parse(fechaIso) - ahora.getTime()) / 1000)
  const absoluto = Math.abs(segundos)

  if (absoluto < 60) return 'hace un momento'
  if (absoluto < 3600) return formatoRelativo.format(Math.round(segundos / 60), 'minute')
  if (absoluto < 86_400) return formatoRelativo.format(Math.round(segundos / 3600), 'hour')
  return formatoRelativo.format(Math.round(segundos / 86_400), 'day')
}