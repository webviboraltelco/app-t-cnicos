// archivo: backend/src/domain/disponibilidad.ts
// Arma los puertos de UNA caja con lo que ya está guardado en la base. Función pura: no consulta nada.
import { clasificarPuerto, type EstadoPuerto, type EstadoWispro } from './clasificacion.js';

/** Un dato sin verificación exitosa por más de este tiempo ya no es confiable → SIN_VERIFICAR. */
export const DATO_VENCIDO_HORAS = 24;

export interface CajaParaDisponibilidad {
  numeroPuertos: number | null;
  primerPuerto: 0 | 1;
  estado: 'PLANEADA' | 'INSTALADA';
}

export interface OnuEnPuerto {
  contrato: string | null;
  puerto: number;
}

/** Lo guardado en `contratos_estado` para un contrato. */
export interface ContratoGuardado {
  wispro: Exclude<EstadoWispro, 'SIN_RESPUESTA'> | null;
  wisproVerificadoEn: Date | null;
  scordsoft: string[] | null;
  scordsoftVerificadoEn: Date | null;
}

export interface PuertoDisponibilidad {
  numero: number;
  estado: EstadoPuerto;
  motivo: string;
  contratos: string[];
  /** El dato MÁS VIEJO usado para clasificar (para mostrar "verificado hace X"). */
  verificadoEn: Date | null;
}

export interface Disponibilidad {
  puertos: PuertoDisponibilidad[];
  libres: number;
  /** Puertos que de verdad se pueden ofrecer: solo si la caja está INSTALADA. */
  vendibles: number;
  problemaCaja: string | null;
}

export function esVigente(fecha: Date | null, ahora: Date): boolean {
  return fecha !== null && ahora.getTime() - fecha.getTime() <= DATO_VENCIDO_HORAS * 3_600_000;
}

function masVieja(a: Date | null, b: Date | null): Date | null {
  if (a === null) return b;
  if (b === null) return a;
  return a < b ? a : b;
}

function clasificarUno(
  numero: number,
  aqui: OnuEnPuerto[],
  contratos: Map<string, ContratoGuardado>,
  ahora: Date,
): PuertoDisponibilidad {
  const listaContratos = aqui.map((o) => o.contrato ?? '(sin contrato)');

  // Sin ONU → LIBRE
  if (aqui.length === 0) {
    const r = clasificarPuerto({ tieneOnu: false, contratoValido: false, wispro: 'SIN_RESPUESTA', scordsoft: null });
    return { numero, ...r, contratos: [], verificadoEn: null };
  }

  // Caso A del manual: dos o más ONU en el mismo puerto
  if (aqui.length > 1) {
    return {
      numero,
      estado: 'POR_CORREGIR',
      motivo: `${aqui.length} ONU registradas en el mismo puerto`,
      contratos: listaContratos,
      verificadoEn: null,
    };
  }

  const contrato = aqui[0]!.contrato;
  if (contrato === null) {
    const r = clasificarPuerto({ tieneOnu: true, contratoValido: false, wispro: 'SIN_RESPUESTA', scordsoft: null });
    return { numero, ...r, contratos: listaContratos, verificadoEn: null };
  }

  // Opción B: se usa el último dato bueno, salvo que esté vencido
  const c = contratos.get(contrato);
  const wisproVigente = c !== undefined && c.wispro !== null && esVigente(c.wisproVerificadoEn, ahora);
  const scordsoftVigente = c !== undefined && c.scordsoft !== null && esVigente(c.scordsoftVerificadoEn, ahora);

  const r = clasificarPuerto({
    tieneOnu: true,
    contratoValido: true,
    wispro: wisproVigente ? c!.wispro! : 'SIN_RESPUESTA',
    scordsoft: scordsoftVigente ? c!.scordsoft : null,
  });

  let motivo = r.motivo;
  if (r.estado === 'SIN_VERIFICAR') {
    motivo = c === undefined
      ? 'El contrato aún no se ha verificado'
      : `Sin verificación exitosa en las últimas ${DATO_VENCIDO_HORAS} h`;
  }

  return {
    numero,
    estado: r.estado,
    motivo,
    contratos: [contrato],
    verificadoEn: c ? masVieja(c.wisproVerificadoEn, c.scordsoftVerificadoEn) : null,
  };
}

/** Puertos de una caja con su estado, a partir de lo guardado en la base. */
export function disponibilidadCaja(
  caja: CajaParaDisponibilidad,
  onus: OnuEnPuerto[],
  contratos: Map<string, ContratoGuardado>,
  ahora: Date,
): Disponibilidad {
  if (caja.numeroPuertos === null) {
    return { puertos: [], libres: 0, vendibles: 0, problemaCaja: 'La caja no tiene número de puertos en SmartOLT' };
  }

  const puertos: PuertoDisponibilidad[] = [];
  for (let n = caja.primerPuerto; n < caja.primerPuerto + caja.numeroPuertos; n++) {
    puertos.push(clasificarUno(n, onus.filter((o) => o.puerto === n), contratos, ahora));
  }

  const libres = puertos.filter((p) => p.estado === 'LIBRE').length;
  return {
    puertos,
    libres,
    vendibles: caja.estado === 'INSTALADA' ? libres : 0, // una caja PLANEADA nunca ofrece puertos
    problemaCaja: null,
  };
}