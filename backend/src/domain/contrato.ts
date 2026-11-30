// archivo: backend/src/domain/contrato.ts

/** Prefijo que Scordsoft antepone al contrato. Fijo por ahora. */
const SCORDSOFT_PREFIJO = '01';
const SCORDSOFT_DIGITOS = 8;

/**
 * Convierte el texto que viene de SmartOLT o Wispro en un número de contrato limpio.
 * Devuelve null si el texto no es un contrato válido (vacío, con letras, etc.).
 *
 *   '33926'   -> '33926'
 *   ' 033926' -> '33926'
 *   '3S210'   -> null   (mal digitado)
 *   ''        -> null
 */
export function normalizarContrato(valor: string | null | undefined): string | null {
  const limpio = (valor ?? '').trim();
  if (!/^\d{1,8}$/.test(limpio)) return null;

  const sinCeros = limpio.replace(/^0+/, '');
  return sinCeros === '' ? null : sinCeros;
}

/** '33926' -> '0100033926' */
export function aCodigoScordsoft(contrato: string): string {
  return SCORDSOFT_PREFIJO + contrato.padStart(SCORDSOFT_DIGITOS, '0');
}

/** '0100033926' -> '33926' (o null si no tiene el formato esperado) */
export function desdeCodigoScordsoft(codigo: string): string | null {
  const limpio = codigo.trim();
  if (!limpio.startsWith(SCORDSOFT_PREFIJO)) return null;
  if (limpio.length !== SCORDSOFT_PREFIJO.length + SCORDSOFT_DIGITOS) return null;
  return normalizarContrato(limpio.slice(SCORDSOFT_PREFIJO.length));
}
