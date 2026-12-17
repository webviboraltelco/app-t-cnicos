// archivo: backend/src/domain/atenciones.ts
// Reglas de las atenciones de Scordsoft: qué cuenta como revisión y la ventana de 30 días.
// Funciones puras: sin red ni base de datos.

/** La API de Scordsoft devuelve como máximo las 10 atenciones más nuevas. */
export const LIMITE_ATENCIONES_API = 10;

/** Tipos que cuentan como revisión (ya normalizados: sin número, sin tildes, en mayúsculas). */
const TIPOS_REVISION = new Set(['REVISION TELECOMUNICACIONES Y TELEMATICOS', 'REVISION TV DIGITAL']);

/** Lista blanca: solo estos estados cuentan. ANULADA no cuenta: no hubo visita. */
export const ESTADOS_QUE_CUENTAN = ['REGISTRADA', 'ASIGNADA', 'EJECUTADA', 'DESCARGADA'] as const;
const ESTADOS_CONOCIDOS = new Set<string>([...ESTADOS_QUE_CUENTAN, 'ANULADA']);
const SET_ESTADOS_QUE_CUENTAN = new Set<string>(ESTADOS_QUE_CUENTAN);

/** Mayúsculas, sin tildes y sin espacios de más. */
function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita tildes
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** "N° 69709 - Revisión  TV digital" → "REVISION TV DIGITAL" */
export function normalizarTipo(tipo: string): string {
  return normalizarTexto(tipo.replace(/^\s*N\s*[°º]?\s*\d+\s*-\s*/i, '')); // quita el consecutivo del inicio
}

export function esRevision(tipo: string): boolean {
  return TIPOS_REVISION.has(normalizarTipo(tipo));
}

/** Un estado que no conocemos: NO cuenta, pero se reporta para decidir qué hacer con él. */
export function esEstadoDesconocido(estado: string): boolean {
  return !ESTADOS_CONOCIDOS.has(normalizarTexto(estado));
}

export interface AtencionParaConteo {
  tipo: string;
  estado: string;
  fecha: string; // 'AAAA-MM-DD'
}

/** Es revisión por su tipo Y su estado está en la lista blanca. */
export function cuentaComoRevision(atencion: Pick<AtencionParaConteo, 'tipo' | 'estado'>): boolean {
  return esRevision(atencion.tipo) && SET_ESTADOS_QUE_CUENTAN.has(normalizarTexto(atencion.estado));
}

const PATRON_CORREO = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PATRON_NUMERO = /\+?\d[\d\s.-]*\d/g;

/**
 * Cambia teléfonos (7 o más dígitos, con o sin espacios/guiones) y correos por ***.
 * NO se aplica al guardar (los ADMIN ven la observación completa).
 * Se usa cuando algo SALE del sistema: WhatsApp, exportes, capturas.
 */
export function enmascararObservacion(texto: string | null | undefined): string | null {
  if (!texto) return null;
  return texto
    .replace(PATRON_CORREO, '***')
    .replace(PATRON_NUMERO, (encontrado) => (encontrado.replace(/\D/g, '').length >= 7 ? '***' : encontrado));
}

/** Primer día de la ventana: con 30 días y hoy = 2026-12-17 → 2026-11-18 (hoy cuenta como día 1). */
export function inicioVentana(hoy: string, dias: number): string {
  const fecha = new Date(`${hoy}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - (dias - 1));
  return fecha.toISOString().slice(0, 10);
}

export interface ConteoRevisiones {
  cantidad: number;
  /** true: la API cortó en 10 y todas están dentro de la ventana → hay "10+" atenciones, no un número exacto */
  puedeHaberMas: boolean;
  desde: string;
}

export function contarRevisiones(
  atenciones: readonly AtencionParaConteo[],
  hoy: string,
  dias = 30,
): ConteoRevisiones {
  const desde = inicioVentana(hoy, dias);
  // 'AAAA-MM-DD' se puede comparar como texto: '2026-11-18' < '2026-12-17'
  const enVentana = (fecha: string) => fecha >= desde && fecha <= hoy;

  const cantidad = atenciones.filter((a) => cuentaComoRevision(a) && enVentana(a.fecha)).length;

  const masAntigua = atenciones.reduce<string | null>(
    (min, a) => (min === null || a.fecha < min ? a.fecha : min),
    null,
  );
  const puedeHaberMas = atenciones.length >= LIMITE_ATENCIONES_API && masAntigua !== null && masAntigua >= desde;

  return { cantidad, puedeHaberMas, desde };
}