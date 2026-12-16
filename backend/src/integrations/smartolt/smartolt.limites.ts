// archivo: backend/src/integrations/smartolt/smartolt.limites.ts
// Leer y evaluar el cupo de la API de SmartOLT. Sin secretos ni conexiones: se puede probar solo.

export interface ConsumoSmartOlt {
  /** Respuestas HTTP recibidas (incluye 429 y 5xx: también gastan cupo) */
  llamadas: number;
  /** X-RateLimit-Remaining de la última respuesta. null si SmartOLT no lo mandó */
  restantesEnLaHora: number | null;
  /** X-RateLimit-Limit (por defecto 1.000 por hora). null si no lo mandó */
  limitePorHora: number | null;
}

/** Avisar cuando quede menos del 20 % del cupo de la hora. */
export const UMBRAL_CUPO_BAJO = 0.2;

function numeroDeEncabezado(valor: string | null): number | null {
  if (valor === null) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : null;
}

/** Los encabezados X-RateLimit-* de una respuesta (sin importar mayúsculas). */
export function leerLimites(encabezados: Headers): { limite: number | null; restantes: number | null } {
  return {
    limite: numeroDeEncabezado(encabezados.get('x-ratelimit-limit')),
    restantes: numeroDeEncabezado(encabezados.get('x-ratelimit-remaining')),
  };
}

/** ¿Queda menos del umbral? Si no hay datos, no se alarma (no inventamos). */
export function cupoBajo(consumo: ConsumoSmartOlt, umbral: number = UMBRAL_CUPO_BAJO): boolean {
  const { restantesEnLaHora, limitePorHora } = consumo;
  if (restantesEnLaHora === null || limitePorHora === null || limitePorHora === 0) return false;
  return restantesEnLaHora / limitePorHora < umbral;
}