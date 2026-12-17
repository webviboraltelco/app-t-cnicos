// archivo: frontend/src/api/estudio.ts
import { pedirApi } from './cliente'

export type ListaEstudio = 'pidenMucho' | 'preventivo'

/** Umbrales de potencia: los manda el backend (una sola fuente de verdad). */
export type Umbrales = { buenaDbm: number; malaDbm: number }

export type Ventana = { desde: string; hasta: string; dias: number }

export type ContratoEstudio = {
  contrato: string
  revisiones: number
  puedeHaberMas: boolean // true = "10+": la API de Scordsoft solo trae 10
  ultimaRevision: string | null
  totalAtenciones: number
  atencionMasAntigua: string | null
  minimaDbm: number | null
  promedioDbm: number | null
  diasMala: number
  diasRegular: number
  diasConPotencia: number
}

export type Estudio = {
  ventana: Ventana
  minimoRevisiones: number
  umbrales: Umbrales
  cobertura: {
    contratosConsultados: number
    contratosEnSmartOlt: number
    ultimaConsulta: string | null // ISO en UTC
    potenciaDesde: string | null
  }
  pidenMucho: ContratoEstudio[]
  preventivo: ContratoEstudio[]
}

export type PotenciaDia = {
  fecha: string
  minimaDbm: number | null
  maximaDbm: number | null
  promedioDbm: number | null
  buenas: number
  regulares: number
  malas: number
  los: number
  sinEnergia: number
  offline: number
  sinDato: number
}

export type AtencionEstudio = {
  idAtencion: number
  tipo: string
  esRevision: boolean
  cuenta: boolean
  estado: string
  fechaRegistro: string
  motivo: string | null
  observacion: string | null // completa, puede tener teléfonos: solo ADMIN, nunca a la consola
}

export type DetalleContrato = {
  contrato: string
  ventana: Ventana
  umbrales: Umbrales
  potenciaDiaria: PotenciaDia[]
  atenciones: AtencionEstudio[]
}

export function obtenerEstudio(): Promise<Estudio> {
  return pedirApi<Estudio>('/interna/estudio')
}

export function obtenerDetalleContrato(contrato: string): Promise<DetalleContrato> {
  return pedirApi<DetalleContrato>(`/interna/estudio/contratos/${encodeURIComponent(contrato)}`)
}