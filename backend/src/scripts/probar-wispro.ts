// archivo: backend/src/scripts/probar-wispro.ts
// Diagnóstico de SOLO LECTURA contra Wispro. No imprime nombres, cédulas, IPs, claves ni coordenadas exactas.
// Uso: npm run probar:wispro -- --contratos 33926,37581
import { parseArgs } from 'node:util';
import { normalizarContrato } from '../domain/contrato.js';
import { WisproClient, WisproError } from '../integrations/wispro/wispro.client.js';

const CONTRATOS_BETANIA = '33926,37581,36039,44942';

const { values } = parseArgs({
  options: { contratos: { type: 'string', default: CONTRATOS_BETANIA } },
});

const ESTADO_LEGIBLE: Record<string, string> = {
  enabled: 'Habilitado → Ocupado',
  alerted: 'Alertado → Ocupado',
  disabled: 'Deshabilitado → Suspendido',
  degraded: 'Degradado → Ocupado (revisar)',
};

/** ¿La coordenada cae dentro de Colombia? Detecta lat/lng invertidas o basura. */
const enColombia = (lat: number | null, lng: number | null) =>
  lat !== null && lng !== null && lat > -4.3 && lat < 13.5 && lng > -79.1 && lng < -66.8;

/** Muestra solo los últimos 4 caracteres del serial, suficiente para compararlo con SmartOLT. */
const serialCorto = (sn: string | null) => (sn ? `…${sn.slice(-4)}` : 'sin serial');

async function main() {
  const wispro = WisproClient.desdeEnv();
  console.log('\n📄 Contratos en Wispro (buscados por número de contrato = ID personalizado del cliente)');

  for (const crudo of values.contratos.split(',')) {
    const numero = normalizarContrato(crudo.trim());
    if (!numero) {
      console.log(`   ${crudo.trim()}: ❌ formato inválido`);
      continue;
    }

    const encontrados = await wispro.buscarPorNumeroContrato(numero);
    if (encontrados.length === 0) {
      console.log(`   ${numero}: 🗑️  no existe en Wispro (posible retirado → confirmar en Scordsoft)`);
      continue;
    }
    if (encontrados.length > 1) {
      console.log(`   ${numero}: ⚠️  ${encontrados.length} contratos con el mismo número (revisar en Wispro)`);
    }

    for (const c of encontrados) {
      const coords = enColombia(c.latitude, c.longitude) ? '✅' : '❌';
      console.log(
        `   ${numero}: ${ESTADO_LEGIBLE[c.state] ?? c.state} | coordenadas ${coords} | ` +
          `NAP en Wispro: ${c.nap_name ?? '—'} | ONT ${serialCorto(c.ont_serial_number)} | interno #${c.public_id}`,
      );
    }
  }
}

main().catch((error: unknown) => {
  if (error instanceof WisproError) console.error(`\n❌ ${error.message}`);
  else console.error('\n❌ Error inesperado:', error);
  process.exit(1);
});
