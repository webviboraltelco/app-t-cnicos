// archivo: frontend/src/dominio/estudio.ts
// Ayudas de presentación del estudio. Funciones puras: se prueban sin navegador.
import type { Umbrales } from '../api/estudio'

export type Calidad = 'buena' | 'regular' | 'mala'

/** La misma regla que el backend, pero con los umbrales que MANDA el backend. */
export function calidadDe(dbm: number, umbrales: Umbrales): Calidad {
  if (dbm > umbrales.buenaDbm) return 'buena'
  if (dbm > umbrales.malaDbm) return 'regular'
  return 'mala'
}

/** Todas las fechas 'AAAA-MM-DD' entre desde y hasta (incluidas). En UTC para no correr días. */
export function diasDeVentana(desde: string, hasta: string): string[] {
  const dias: string[] = []
  const fecha = new Date(`${desde}T00:00:00Z`)
  const fin = new Date(`${hasta}T00:00:00Z`)
  while (fecha <= fin) {
    dias.push(fecha.toISOString().slice(0, 10))
    fecha.setUTCDate(fecha.getUTCDate() + 1)
  }
  return dias
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/**
 * '2026-12-01' → '1 dic'. Se arma con el texto, SIN new Date():
 * new Date('2026-12-01') es medianoche UTC = 30 de noviembre en Colombia.
 */
export function fechaCorta(fecha: string, conAnio = false): string {
  const [anio, mes, dia] = fecha.split('-')
  const texto = `${Number(dia)} ${MESES[Number(mes) - 1] ?? '?'}`
  return conAnio ? `${texto} ${anio}` : texto
}

export function formatearDbm(dbm: number | null): string {
  if (dbm === null) return '—'
  return `${dbm.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} dBm`
}

/** "N° 69709 - REVISION TV DIGITAL" → "REVISION TV DIGITAL" */
export function quitarConsecutivo(tipo: string): string {
  return tipo.replace(/^\s*N\s*[°º]?\s*\d+\s*-\s*/i, '').trim()
}