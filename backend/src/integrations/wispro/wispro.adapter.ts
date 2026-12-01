// archivo: backend/src/integrations/wispro/wispro.adapter.ts
import type { EstadoWispro } from '../../domain/clasificacion.js';
import type { WisproContrato } from './wispro.schemas.js';

/**
 * Diccionario: lo que dice Wispro → lo que entiende nuestra clasificación.
 * 'degraded' NO está a propósito: hasta que el Jefe de internet confirme qué significa,
 * cae en INCONSISTENTE y el puerto sale POR_CORREGIR para que alguien lo revise.
 */
const TRADUCCION = new Map<string, EstadoWispro>([
  ['enabled', 'HABILITADO'],
  ['alerted', 'HABILITADO'],
  ['disabled', 'DESHABILITADO'],
]);

/** Traduce los contratos que devolvió Wispro para UN número de contrato. */
export function aEstadoWispro(contratos: WisproContrato[]): EstadoWispro {
  if (contratos.length === 0) return 'NO_EXISTE';
  if (contratos.length > 1) return 'INCONSISTENTE';

  const estado = contratos[0]!.state;
  return TRADUCCION.get(estado) ?? 'INCONSISTENTE';
}