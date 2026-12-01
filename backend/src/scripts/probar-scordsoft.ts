// archivo: backend/src/scripts/probar-scordsoft.ts
// Diagnóstico de SOLO LECTURA contra Scordsoft. No imprime precios ni datos personales.
// Uso: npm run probar:scordsoft -- --contratos 33926,37581
import { parseArgs } from 'node:util';
import { normalizarContrato } from '../domain/contrato.js';
import { ScordsoftClient, ScordsoftError } from '../integrations/scordsoft/scordsoft.client.js';
import { aEstadosInternet } from '../integrations/scordsoft/scordsoft.adapter.js';

// Provisional: el Jefe de internet debe confirmar qué nombres corresponden a internet.
const SERVICIOS_INTERNET = ['TELECOMUNICACIONES Y TELEMATICOS'];
const PAUSA_MS = 500;

const { values } = parseArgs({
  options: {
    contratos: { type: 'string', default: '33926,37581,36039,44942' },
  },
});

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const scordsoft = ScordsoftClient.desdeEnv();
  console.log('\n🧾 Servicio de internet en Scordsoft');

  for (const crudo of values.contratos.split(',')) {
    const contrato = normalizarContrato(crudo.trim());
    if (!contrato) {
      console.log(`   ${crudo.trim()}: ❌ formato inválido`);
      continue;
    }

    const servicios = await scordsoft.serviciosDeContrato(contrato);
    const internet = aEstadosInternet(servicios);

    if (internet.length === 0) {
      console.log(`   ${contrato}: ❓ sin servicio de internet (${servicios.length} servicios en total) → Por corregir`);
    } else if (internet.length === 1) {
      console.log(`   ${contrato}: ${internet[0]}`);
    } else {
      const estados = internet.join(', ');
      console.log(`   ${contrato}: ⚠️  anomalía: ${internet.length} servicios de internet (${estados})`);
    }

    await esperar(PAUSA_MS); // cuidamos a Scordsoft: una consulta a la vez, con pausa
  }
}

main().catch((error: unknown) => {
  if (error instanceof ScordsoftError) console.error(`\n❌ ${error.message}`);
  else console.error('\n❌ Error inesperado:', error);
  process.exit(1);
});