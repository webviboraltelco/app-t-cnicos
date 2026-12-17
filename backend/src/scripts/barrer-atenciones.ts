// archivo: backend/src/scripts/barrer-atenciones.ts
// Uso:  npm run barrer:atenciones -- --limite 5
//       npm run barrer:atenciones -- --limite 50 --pausa 1000
import { parseArgs } from 'node:util';
import { cerrarPool, obtenerPool } from '../db/pool.js';
import { ScordsoftClient } from '../integrations/scordsoft/scordsoft.client.js';
import { barrerAtenciones } from '../services/barrer-atenciones.service.js';
import { logger } from '../utils/logger.js';

const { values } = parseArgs({
  options: {
    limite: { type: 'string', default: '50' },
    pausa: { type: 'string', default: '1000' },
  },
});

const limite = Number(values.limite);
const pausaMs = Number(values.pausa);
if (!Number.isInteger(limite) || limite < 1 || limite > 5000) throw new Error('--limite debe ser un entero entre 1 y 5000');
if (!Number.isInteger(pausaMs) || pausaMs < 500) throw new Error('--pausa debe ser de al menos 500 ms (para no saturar Scordsoft)');

const scordsoft = ScordsoftClient.desdeEnv();

try {
  const resultado = await barrerAtenciones(obtenerPool(), {
    limite,
    pausaMs,
    consultar: (contrato) => scordsoft.atencionesDeContrato(contrato),
  });
  logger.info({ resultado }, 'Barrido de atenciones terminado');
} catch (err) {
  logger.error({ err }, 'El barrido de atenciones falló');
  process.exitCode = 1;
} finally {
  await cerrarPool();
}