// archivo: backend/src/scripts/clasificar-caja.ts
// Clasifica todos los puertos de UNA caja cruzando SmartOLT + Wispro + Scordsoft. Solo lectura.
// Uso: npm run clasificar:caja -- --caja betania
import { parseArgs } from 'node:util';
import { clasificarPuerto, type EstadoPuerto, type EstadoWispro, type ResultadoClasificacion } from '../domain/clasificacion.js';
import { normalizarContrato } from '../domain/contrato.js';
import { ScordsoftClient } from '../integrations/scordsoft/scordsoft.client.js';
import { aEstadosInternet } from '../integrations/scordsoft/scordsoft.adapter.js';
import { SmartOltClient } from '../integrations/smartolt/smartolt.client.js';
import { armarPuertos, type PuertoCaja } from '../integrations/smartolt/smartolt.adapter.js';
import type { SmartOltOnu } from '../integrations/smartolt/smartolt.schemas.js';
import { WisproClient } from '../integrations/wispro/wispro.client.js';
import { aEstadoWispro } from '../integrations/wispro/wispro.adapter.js';

const { values } = parseArgs({ options: { caja: { type: 'string', default: 'betania' } } });

const ICONO: Record<EstadoPuerto, string> = {
  LIBRE: '🟢', OCUPADO: '🔵', SUSPENDIDO: '🟡', RECUPERABLE: '🟠', POR_CORREGIR: '🔴', SIN_VERIFICAR: '⚪',
};

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Se crean dentro de main(): si falta un token en el .env, el error sale ordenado.
let wispro: WisproClient;
let scordsoft: ScordsoftClient;

/** Wispro → EstadoWispro. Si la consulta falla, SIN_RESPUESTA (no tumba la caja). */
async function consultarWispro(contrato: string): Promise<EstadoWispro> {
  try {
    return aEstadoWispro(await wispro.buscarPorNumeroContrato(contrato));
  } catch (error) {
    console.warn(`   ⚠️  Wispro falló con ${contrato}: ${(error as Error).message}`);
    return 'SIN_RESPUESTA';
  }
}

/** Scordsoft → estados de internet. Si la consulta falla, null (no tumba la caja). */
async function consultarScordsoft(contrato: string): Promise<string[] | null> {
  try {
    return aEstadosInternet(await scordsoft.serviciosDeContrato(contrato));
  } catch (error) {
    console.warn(`   ⚠️  Scordsoft falló con ${contrato}: ${(error as Error).message}`);
    return null;
  }
}

/** Clasifica UN puerto según cuántas ONU tiene y lo que dicen los 3 sistemas. */
async function clasificar(puerto: PuertoCaja): Promise<ResultadoClasificacion> {
  if (puerto.onus.length > 1) {
    const contratos = puerto.onus.map((o) => o.address || 'sin contrato').join(' y ');
    return { estado: 'POR_CORREGIR', motivo: `${puerto.onus.length} ONU registradas en este puerto: ${contratos}` };
  }

  const onu: SmartOltOnu | undefined = puerto.onus[0];
  if (!onu) return clasificarPuerto({ tieneOnu: false, contratoValido: false, wispro: 'NO_EXISTE', scordsoft: [] });

  const contrato = normalizarContrato(onu.address);
  if (!contrato) return clasificarPuerto({ tieneOnu: true, contratoValido: false, wispro: 'NO_EXISTE', scordsoft: [] });

  // Wispro y Scordsoft al mismo tiempo: no dependen uno del otro.
  const [estadoWispro, estadosScordsoft] = await Promise.all([consultarWispro(contrato), consultarScordsoft(contrato)]);
  return clasificarPuerto({ tieneOnu: true, contratoValido: true, wispro: estadoWispro, scordsoft: estadosScordsoft });
}

async function main() {
  const smartolt = SmartOltClient.desdeEnv();
  wispro = WisproClient.desdeEnv();
  scordsoft = ScordsoftClient.desdeEnv();

  const nombre = values.caja;
  console.log(`\n📦 Clasificando la caja "${nombre}" (SmartOLT + Wispro + Scordsoft, solo lectura)\n`);

  // 1. SmartOLT: la caja y sus ONU
  const caja = (await smartolt.listarSplitters()).find((s) => s.name === nombre);
  if (!caja) throw new Error(`No existe en SmartOLT una caja llamada "${nombre}"`);

  const onus: SmartOltOnu[] = [];
  for await (const pagina of smartolt.listarOnus({ odb: nombre })) onus.push(...pagina);

  const armada = armarPuertos(caja, onus.filter((o) => o.odb_name === nombre));
  if (armada.problemaCaja) {
    console.log(`🔴 ${armada.problemaCaja}`);
    return;
  }

  // 2. Cada puerto: cruzar y clasificar
  const conteo = new Map<EstadoPuerto, number>();
  for (const puerto of armada.puertos) {
    const r = await clasificar(puerto);
    conteo.set(r.estado, (conteo.get(r.estado) ?? 0) + 1);
    const contrato = puerto.onus[0]?.address || '—';
    console.log(`   Puerto ${String(puerto.numero).padStart(2)}  ${ICONO[r.estado]} ${r.estado.padEnd(13)} contrato ${contrato.padEnd(6)}  ${r.motivo}`);
    if (puerto.onus.length > 0) await esperar(300); // cuidamos a Wispro y Scordsoft
  }

  // 3. Anomalías de registro (casos B y C)
  if (armada.anomalias.length > 0) {
    console.log('\n⚠️  Anomalías de registro (lista de trabajo del Jefe de internet):');
    for (const a of armada.anomalias) console.log(`   · ${a.detalle}`);
  }

  // 4. Resumen
  const resumen = [...conteo].map(([estado, n]) => `${ICONO[estado]} ${n} ${estado}`).join('   ');
  console.log(`\nResumen: ${resumen}   ·   anomalías: ${armada.anomalias.length}`);
}

main().catch((error: unknown) => {
  console.error(`\n❌ ${(error as Error).message}`);
  process.exit(1);
});