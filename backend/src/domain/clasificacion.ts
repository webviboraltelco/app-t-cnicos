// archivo: backend/src/domain/clasificacion.ts

/** Los 6 estados posibles de un puerto de caja NAP. */
export type EstadoPuerto =
  | 'LIBRE'
  | 'OCUPADO'
  | 'SUSPENDIDO'
  | 'RECUPERABLE'
  | 'POR_CORREGIR'
  | 'SIN_VERIFICAR';

/** Lo que dice Wispro del contrato, ya simplificado. */
export type EstadoWispro = 'HABILITADO' | 'DESHABILITADO' | 'NO_EXISTE' | 'SIN_RESPUESTA' | 'INCONSISTENTE'  | 'SIN_RESPUESTA' ;

/** Los datos de UN puerto, tal como los ven los 3 sistemas. */
export interface DatosPuerto {
  /** SmartOLT: ¿hay una ONU registrada en este puerto? */
  tieneOnu: boolean;
  /** SmartOLT: ¿el contrato escrito en la ONU tiene formato válido? */
  contratoValido: boolean;
  /** Wispro: estado del contrato. */
  wispro: EstadoWispro;
  /** Scordsoft: estados de los servicios de INTERNET del contrato. null = Scordsoft no respondió. */
  scordsoft: string[] | null;
}

/** Lo que devuelve la clasificación: el estado y el porqué (para el técnico). */
export interface ResultadoClasificacion {
  estado: EstadoPuerto;
  motivo: string;
}

// Valores de Scordsoft. Si se confirma que existe 'INACTIVO' como retiro, se agrega aquí y en nada más.
const ESTADOS_ACTIVO = ['ACTIVO'];
const ESTADOS_CORTADO = ['CORTADO'];
const ESTADOS_RETIRO = ['RETIRADO'];

type Internet = 'ACTIVO' | 'CORTADO' | 'RETIRADO' | 'SIN_INTERNET' | 'DESCONOCIDO';

/** Traduce el estado de Scordsoft a una de nuestras categorías. */
function categoriaInternet(estado: string | undefined): Internet {
  if (estado === undefined) return 'SIN_INTERNET';
  if (ESTADOS_ACTIVO.includes(estado)) return 'ACTIVO';
  if (ESTADOS_CORTADO.includes(estado)) return 'CORTADO';
  if (ESTADOS_RETIRO.includes(estado)) return 'RETIRADO';
  return 'DESCONOCIDO';
}

/** Aplica el árbol de decisión acordado con el equipo técnico. */
export function clasificarPuerto(datos: DatosPuerto): ResultadoClasificacion {
  // 1. ¿Hay ONU?
  if (!datos.tieneOnu) return { estado: 'LIBRE', motivo: 'No hay ONU en el puerto' };

  // 2. ¿El contrato está bien escrito?
  if (!datos.contratoValido) {
    return { estado: 'POR_CORREGIR', motivo: 'Contrato vacío o mal escrito en SmartOLT' };
  }

  // 3. ¿Algún sistema no respondió?
  if (datos.wispro === 'SIN_RESPUESTA' || datos.scordsoft === null) {
    return { estado: 'SIN_VERIFICAR', motivo: 'Wispro o Scordsoft no respondió; se reintentará' };
  }

  // 4. Anomalías de Scordsoft
  if (datos.scordsoft.length > 1) {
    return { estado: 'POR_CORREGIR', motivo: `Hay ${datos.scordsoft.length} servicios de internet en Scordsoft` };
  }
  const estadoScordsoft = datos.scordsoft[0];
  const internet = categoriaInternet(estadoScordsoft);
  if (internet === 'DESCONOCIDO') {
    return { estado: 'POR_CORREGIR', motivo: `Estado desconocido en Scordsoft: ${estadoScordsoft}` };
  }

  // 5. Wispro + Scordsoft
  switch (datos.wispro) {
    case 'HABILITADO':
      if (internet === 'ACTIVO') return { estado: 'OCUPADO', motivo: 'Cliente activo' };
      if (internet === 'CORTADO') return { estado: 'OCUPADO', motivo: 'Reconexión en curso o sin registrar en Scordsoft' };
      if (internet === 'RETIRADO') return { estado: 'POR_CORREGIR', motivo: 'Retirado en Scordsoft pero activo en Wispro (posible servicio sin cobro)' };
      return { estado: 'POR_CORREGIR', motivo: 'Activo en Wispro pero sin internet en Scordsoft' };

    case 'DESHABILITADO':
      if (internet === 'CORTADO') return { estado: 'SUSPENDIDO', motivo: 'Cortado por mora' };
      if (internet === 'ACTIVO') return { estado: 'SUSPENDIDO', motivo: 'Corte en curso o sin registrar en Scordsoft' };
      if (internet === 'RETIRADO') return { estado: 'POR_CORREGIR', motivo: 'Retirado en Scordsoft pero el contrato sigue en Wispro' };
      return { estado: 'POR_CORREGIR', motivo: 'Deshabilitado en Wispro y sin internet en Scordsoft' };

    case 'NO_EXISTE':
      if (internet === 'RETIRADO') return { estado: 'RECUPERABLE', motivo: 'Equipo devuelto: borrar la ONU de SmartOLT' };
      return { estado: 'POR_CORREGIR', motivo: 'No existe en Wispro y Scordsoft no lo tiene retirado' };

    case 'INCONSISTENTE':
      return { estado: 'POR_CORREGIR', motivo: 'Datos inconsistentes en Wispro (contrato duplicado o estado desconocido)' };
  }
}