// archivo: backend/src/scripts/explorar-wispro.ts
// Exploración de SOLO LECTURA: cuenta registros y muestra NOMBRES de campos (no datos personales).
import { env } from '../config/env.js';

if (!env.WISPRO_API_TOKEN) {
  console.error('❌ Falta WISPRO_API_TOKEN en el .env');
  process.exit(1);
}

const BASE = env.WISPRO_BASE_URL.replace(/\/+$/, '');
const CONTRATO_PRUEBA = '33926';

type Respuesta = { status?: number; message?: string; meta?: { pagination?: { total_records?: number } }; data?: unknown };

async function pedir(ruta: string, params: Record<string, string> = {}): Promise<Respuesta> {
  const url = new URL(BASE + ruta);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const r = await fetch(url, {
    headers: { Authorization: env.WISPRO_API_TOKEN!, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  const cuerpo = (await r.json().catch(() => ({}))) as Respuesta;
  return cuerpo;
}

const lista = (c: Respuesta) => (Array.isArray(c.data) ? (c.data as Record<string, unknown>[]) : []);
const resumen = (c: Respuesta) =>
  `status ${c.status ?? '?'} | total ${c.meta?.pagination?.total_records ?? '?'} | en página ${lista(c).length}` +
  (c.message ? ` | mensaje: ${c.message}` : '');

/** Campos cuyo valor sí podemos mostrar (no son datos personales). */
const SEGUROS = /^(id|public_id|state|nap_id|node_id|node_name|coverage_id|plan_id|custom_id|client_custom_id|created_at|name|capacity|contracts_count)$/;

function mostrarPrimero(titulo: string, c: Respuesta, mostrarValores: boolean) {
  const primero = lista(c)[0];
  if (!primero) return;
  console.log(`   ${titulo} → campos: ${Object.keys(primero).sort().join(', ')}`);
  if (mostrarValores) {
    const visibles = Object.fromEntries(Object.entries(primero).filter(([k, v]) => SEGUROS.test(k) && typeof v !== 'object'));
    console.log(`   ${titulo} → valores seguros:`, visibles);
  }
}

async function main() {
  console.log(`\n🔎 Base: ${BASE}\n`);

  for (const ruta of ['/contracts', '/naps', '/nodes', '/coverages', '/olts', '/plans']) {
    const c = await pedir(ruta, { per_page: '1' });
    console.log(`${ruta.padEnd(12)} ${resumen(c)}`);
    if (ruta === '/contracts') mostrarPrimero('primer contrato', c, true);
    if (ruta === '/naps') mostrarPrimero('primera NAP', c, true);
  }

  console.log(`\n🔎 Buscando el contrato ${CONTRATO_PRUEBA} con distintos filtros:`);
  for (const filtro of ['public_id_eq', 'client_custom_id_eq', 'public_id']) {
    const c = await pedir('/contracts', { [filtro]: CONTRATO_PRUEBA, per_page: '1' });
    const encontrado = lista(c)[0];
    console.log(`   ${filtro.padEnd(22)} ${resumen(c)}${encontrado ? ` | public_id=${String(encontrado.public_id)}` : ''}`);
  }

  // Los clientes solo para ver el NOMBRE de los campos (sin valores: tienen datos personales).
  const clientes = await pedir('/clients', { per_page: '1' });
  console.log(`\n/clients     ${resumen(clientes)}`);
  mostrarPrimero('primer cliente', clientes, false);
}

main().catch((e: unknown) => {
  console.error('❌', e instanceof Error ? e.message : e);
  process.exit(1);
});
