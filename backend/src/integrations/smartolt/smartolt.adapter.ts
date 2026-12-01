// archivo: backend/src/integrations/smartolt/smartolt.adapter.ts
import type { SmartOltOnu, SmartOltSplitter } from './smartolt.schemas.js';

/** Un puerto de la caja y las ONU que SmartOLT tiene registradas en él. */
export interface PuertoCaja {
  numero: number;
  /** 0 ONU = libre · 1 = normal · 2 o más = duplicado (caso A) */
  onus: SmartOltOnu[];
}

/** ONU que no se pudo ubicar en ningún puerto (casos B y C). */
export interface AnomaliaRegistro {
  tipo: 'SIN_PUERTO' | 'PUERTO_INEXISTENTE';
  onu: SmartOltOnu;
  detalle: string;
}

export interface CajaArmada {
  puertos: PuertoCaja[];
  anomalias: AnomaliaRegistro[];
  /** Problema de la caja completa (ej. sin capacidad registrada). null = todo bien. */
  problemaCaja: string | null;
}

/** Arma la lista de puertos de UNA caja a partir de las ONU que SmartOLT le asigna. */
export function armarPuertos(caja: SmartOltSplitter, onus: SmartOltOnu[]): CajaArmada {
  const capacidad = caja.nr_of_ports;
  if (capacidad === null || capacidad <= 0) {
    return { puertos: [], anomalias: [], problemaCaja: 'La caja no tiene número de puertos registrado en SmartOLT' };
  }

  // SmartOLT numera desde 1 por defecto; si la caja dice otra cosa, se respeta.
  const primero = caja.first_port_number ?? 1;
  const ultimo = primero + capacidad - 1;

  // 1. Todos los puertos, vacíos.
  const puertos: PuertoCaja[] = [];
  for (let numero = primero; numero <= ultimo; numero++) {
    puertos.push({ numero, onus: [] });
  }

  // 2. Ubicar cada ONU en su puerto.
  const anomalias: AnomaliaRegistro[] = [];
  for (const onu of onus) {
    const contrato = onu.address || 'sin contrato';
    const numero = Number(onu.odb_port);

    // Caso B: sin número de puerto.
    if (onu.odb_port === '' || !Number.isInteger(numero)) {
      anomalias.push({ tipo: 'SIN_PUERTO', onu, detalle: `Contrato ${contrato}: ONU sin número de puerto` });
      continue;
    }
    // Caso C: puerto fuera del rango de la caja.
    if (numero < primero || numero > ultimo) {
      anomalias.push({
        tipo: 'PUERTO_INEXISTENTE',
        onu,
        detalle: `Contrato ${contrato}: ONU en el puerto ${numero}, pero la caja va del ${primero} al ${ultimo}`,
      });
      continue;
    }
    // Normal (o caso A si ya había otra ONU en ese puerto).
    puertos[numero - primero]!.onus.push(onu);
  }

  return { puertos, anomalias, problemaCaja: null };
}