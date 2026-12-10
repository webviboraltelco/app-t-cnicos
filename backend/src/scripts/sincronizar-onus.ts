// archivo: backend/src/scripts/sincronizar-onus.ts
// Copia las ONU de SmartOLT (solo lectura) a Postgres. Correr DESPUÉS de sincronizar:cajas.
// Uso: npm run sincronizar:onus
import { SmartOltClient, SmartOltError } from '../integrations/smartolt/smartolt.client.js';
import type { SmartOltOnu } from '../integrations/smartolt/smartolt.schemas.js';
import { sincronizarOnus } from '../services/sincronizar-onus.service.js';
import { cerrarPool, describirErrorDb, obtenerPool } from '../db/pool.js';

async function main(): Promise<void> {
  const cliente = SmartOltClient.desdeEnv();
  const inicio = Date.now();

  console.log('\nDescargando ONU de SmartOLT (solo lectura)...');
  const onus: SmartOltOnu[] = [];
  for await (const pagina of cliente.listarOnus()) {
    onus.push(...pagina);
    process.stdout.write(`\r  ${onus.length} descargadas`);
  }

  console.log(`\nGuardando en Postgres...`);
  const r = await sincronizarOnus(obtenerPool(), onus);

  console.log('\n=== Resultado ===');
  console.log(`Recibidas  : ${r.recibidas}`);
  console.log(`Guardadas  : ${r.guardadas}`);
  console.log(`Eliminadas : ${r.eliminadas}`);
  console.log(`Tiempo     : ${((Date.now() - inicio) / 1000).toFixed(1)} s`);

  if (!r.fusible.seguro) console.log(`\n🔌 FUSIBLE: ${r.fusible.motivo}`);

  const problemas = Object.entries(r.problemas);
  if (problemas.length) {
    console.log('\n⚠️  Ubicación en caja:');
    for (const [problema, n] of problemas) console.log(`   - ${problema}: ${n}`);
  }

  if (r.rechazadas.length) {
    console.log(`\n❌ No guardadas (${r.rechazadas.length}), primeras 10:`);
    for (const m of r.rechazadas.slice(0, 10)) console.log(`   - ${m}`);
  }
}

main()
  .catch((err: unknown) => {
    const mensaje = err instanceof SmartOltError ? err.message : describirErrorDb(err);
    console.error('\n❌ Falló la sincronización:', mensaje);
    process.exitCode = 1;
  })
  .finally(cerrarPool);