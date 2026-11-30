// archivo: backend/src/scripts/probar-smartolt.ts
// Prueba de solo lectura: consulta SmartOLT y muestra un resumen, SIN datos personales.
//
// Uso:
//   npm run probar:smartolt                          -> toda la red
//   npm run probar:smartolt -- --splitter betania    -> solo las ONU de una caja
//   npm run probar:smartolt -- --zona "La Campina"   -> solo las ONU de una zona
import { parseArgs } from 'node:util';
import { normalizarContrato } from '../domain/contrato.js';
import { SmartOltClient, SmartOltError } from '../integrations/smartolt/smartolt.client.js';

function leerFiltros(): Record<string, string> {
  const { values } = parseArgs({
    options: {
      splitter: { type: 'string' },
      zona: { type: 'string' },
    },
  });

  const filtros: Record<string, string> = {};
  if (values.splitter) filtros.odb = values.splitter;
  if (values.zona) filtros.zone = values.zona;
  return filtros;
}

async function main() {
  const cliente = SmartOltClient.desdeEnv();
  const filtros = leerFiltros();
  const descripcion = Object.keys(filtros).length
    ? Object.entries(filtros).map(([k, v]) => `${k}=${v}`).join(', ')
    : 'toda la red';
  console.log(`\nConsultando SmartOLT (solo lectura) — filtro: ${descripcion}`);

  // ----- Splitters -----
  const splitters = await cliente.listarSplitters();
  const conCoordenadas = splitters.filter((s) => s.latitude !== null && s.longitude !== null);
  const conExternalId = splitters.filter((s) => s.external_id !== '');

  console.log('\n=== Splitters (cajas NAP) ===');
  console.log(`Total:              ${splitters.length}`);
  console.log(`Con coordenadas:    ${conCoordenadas.length}`);
  console.log(`Con external ID:    ${conExternalId.length}`);
  console.log('Nombres (máx. 10):  ', splitters.slice(0, 10).map((s) => s.name).join(' | ') || '(ninguno)');

  // ----- ONU -----
  let total = 0;
  let conContrato = 0;
  let conSplitter = 0;
  let conPuerto = 0;
  const ejemplos: string[] = [];

  for await (const pagina of cliente.listarOnus(filtros)) {
    for (const onu of pagina) {
      total++;
      const contrato = normalizarContrato(onu.address);
      if (contrato) conContrato++;
      if (onu.odb_name) conSplitter++;
      if (onu.odb_port) conPuerto++;
      if (ejemplos.length < 5) {
        ejemplos.push(`contrato=${contrato ?? '(inválido)'}  splitter=${onu.odb_name || '-'}  puerto=${onu.odb_port || '-'}  OLT=${onu.olt_name} ${onu.board}/${onu.port}`);
      }
    }
  }

  const pct = (n: number) => (total ? `${((n / total) * 100).toFixed(1)} %` : '0 %');

  console.log('\n=== ONU ===');
  console.log(`Total:                    ${total}`);
  console.log(`Con contrato válido:      ${conContrato} (${pct(conContrato)})`);
  console.log(`Con splitter asignado:    ${conSplitter} (${pct(conSplitter)})`);
  console.log(`Con puerto de splitter:   ${conPuerto} (${pct(conPuerto)})`);
  console.log('\nEjemplos:');
  for (const linea of ejemplos) console.log('  ' + linea);
}

main().catch((error) => {
  if (error instanceof SmartOltError) {
    console.error(`\n❌ ${error.message}${error.codigo ? ` (${error.codigo})` : ''}`);
  } else {
    console.error('\n❌ Error inesperado:', error);
  }
  process.exit(1);
});
