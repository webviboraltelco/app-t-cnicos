// archivo: backend/src/integrations/scordsoft/scordsoft.adapter.ts
import type { ScordsoftServicio } from './scordsoft.schemas.js';

/** Nombres de servicio que son INTERNET. Provisional: lo debe confirmar el Jefe de internet. */
export const SERVICIOS_INTERNET = ['TELECOMUNICACIONES Y TELEMATICOS'];

export function aEstadosInternet(servicios: ScordsoftServicio[]): string[] { const internet = servicios.filter((s) => SERVICIOS_INTERNET.includes(s.NombreServicio));
  return internet.map((s) => s.Estado);
}