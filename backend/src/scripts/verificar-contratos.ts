// archivo: backend/src/scripts/verificar-contratos.ts
// Verifica en Wispro y Scordsoft (solo lectura) los contratos de las ONU que están en una caja.
// Correr DESPUÉS de sincronizar:cajas y sincronizar:onus.
// Uso: npm run verificar:contratos
import { WisproClient } from '../integrations/wispro/wispro.client.js';
import { aEstadoWispro } from '../integrations/wispro/wispro.adapter.js';
import { ScordsoftClient } from '../integrations/scordsoft/scordsoft.client.js';
import { aEstadosInternet } from '../integrations/scordsoft/scordsoft.adapter.js';
import { verificarContratos, type Consultores } from '../services/verificar-contratos.service.js';
import { cerrarPool, describirErrorDb, obtenerPool } from '../db/pool.js';

async function main(): Promise<void> {
  const wispro = WisproClient.desdeEnv();
  const scordsoft = ScordsoftClient.desdeEnv();

  const consultores: Consultores = {
    wispro: async (contrato) => {
      const estado = aEstadoWispro(await wispro.buscarPorNumeroContrato(contrato));
      if (estado === 'SIN_RESPUESTA') throw new Error('respuesta vacía');
      return estado;
    },
    scordsoft: async (contrato) => aEstadosInternet(await scordsoft.serviciosDeContrato(contrato)),
  };

  console.log('\nVerificando contratos en Wispro y Scordsoft (solo lectura)...');
  const inicio = Date.now();
  const r = await verificarContratos(obtenerPool(), consultores);

  console.log('\n=== Resultado ===');
  console.log(`Contratos en cajas : ${r.total}`);
  console.log(`Completos          : ${r.completos}`);
  console.log(`Con error          : ${r.conError.length}`);
  console.log(`Tiempo             : ${((Date.now() - inicio) / 1000).toFixed(1)} s`);

  for (const e of r.conError) console.log(`   ⚠️  ${e.contrato}: ${e.error}`);
}

main()
  .catch((err: unknown) => {
    console.error('\n❌ Falló la verificación:', describirErrorDb(err));
    process.exitCode = 1;
  })
  .finally(cerrarPool);