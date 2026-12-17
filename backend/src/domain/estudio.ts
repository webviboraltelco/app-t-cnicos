// archivo: backend/src/domain/estudio.ts
// Arma las dos listas del estudio a partir de una fila por contrato ya consultado.
// Función pura: sin base de datos.
import { LIMITE_ATENCIONES_API } from './atenciones.js';

/** Lo que trae la base por contrato (solo contratos con atenciones consultadas). */
export interface FilaEstudio {
  contrato: string;
  revisiones: number; // revisiones válidas en la ventana
  ultimaRevision: string | null;
  totalAtenciones: number; // todas las guardadas del contrato, de cualquier tipo y fecha
  atencionMasAntigua: string | null;
  minimaDbm: number | null; // peor lectura de la ventana
  promedioDbm: number | null;
  diasMala: number; // días con al menos una lectura mala
  diasRegular: number;
  diasConPotencia: number;
}

export interface ContratoEstudio extends FilaEstudio {
  /** La API solo trae 10: si todas caben en la ventana, puede haber más revisiones ("10+"). */
  puedeHaberMas: boolean;
}

export interface Estudio {
  /** 3 o más revisiones en la ventana: hay que ver qué está fallando. */
  pidenMucho: ContratoEstudio[];
  /** Al menos un día con potencia mala y NO llegan al umbral: ir antes de que se quejen. */
  preventivo: ContratoEstudio[];
}

/** La peor potencia (más negativa) primero; sin dato al final. */
function compararMinima(a: FilaEstudio, b: FilaEstudio): number {
  if (a.minimaDbm === null) return b.minimaDbm === null ? 0 : 1;
  if (b.minimaDbm === null) return -1;
  return a.minimaDbm - b.minimaDbm;
}

export function armarEstudio(
  filas: readonly FilaEstudio[],
  opciones: { desde: string; minimoRevisiones: number },
): Estudio {
  const contratos: ContratoEstudio[] = filas.map((f) => ({
    ...f,
    puedeHaberMas:
      f.totalAtenciones >= LIMITE_ATENCIONES_API && f.atencionMasAntigua !== null && f.atencionMasAntigua >= opciones.desde,
  }));

  const pidenMucho = contratos
    .filter((c) => c.revisiones >= opciones.minimoRevisiones)
    .sort((a, b) => b.revisiones - a.revisiones || b.diasMala - a.diasMala || a.contrato.localeCompare(b.contrato));

  // Opción A: al menos un día malo; los malos de forma constante arriba
  const preventivo = contratos
    .filter((c) => c.diasMala > 0 && c.revisiones < opciones.minimoRevisiones)
    .sort((a, b) => b.diasMala - a.diasMala || compararMinima(a, b) || a.contrato.localeCompare(b.contrato));

  return { pidenMucho, preventivo };
}