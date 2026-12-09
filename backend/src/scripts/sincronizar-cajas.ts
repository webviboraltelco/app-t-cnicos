// archivo: backend/src/scripts/sincronizar-cajas.ts
// Copia las cajas de SmartOLT (solo lectura) a Postgres.
// Uso: npm run sincronizar:cajas
import { SmartOltClient, SmartOltError } from '../integrations/smartolt/smartolt.client.js';
import { sincronizarCajas } from '../services/sincronizar-cajas.service.js';
import { cerrarPool, describirErrorDb, obtenerPool } from '../db/pool.js';

async function main(): Promise<void> {
  const cliente = SmartOltClient.desdeEnv();

  console.log('\nDescargando cajas de SmartOLT (solo lectura)...');
  const splitters = await cliente.listarSplitters();

  console.log(`Guardando ${splitters.length} cajas en Postgres...`);
  const r = await sincronizarCajas(obtenerPool(), splitters);

  console.log('\n=== Resultado ===');
  console.log(`Recibidas : ${r.recibidas}`);
  console.log(`Guardadas : ${r.guardadas}`);

  const cambios = Object.entries(r.cambios);
  console.log(`Cambios   : ${cambios.length ? cambios.map(([t, n]) => `${t} ${n}`).join(' | ') : 'ninguno'}`);

  if (!r.fusible.seguro) console.log(`\n🔌 FUSIBLE: ${r.fusible.motivo}`);

  if (r.rechazadas.length) {
    console.log(`\n❌ No guardadas (${r.rechazadas.length}):`);
    for (const m of r.rechazadas) console.log(`   - ${m}`);
  }

  if (r.avisos.length) {
    console.log(`\n⚠️  Por corregir en SmartOLT (${r.avisos.length}):`);
    for (const a of r.avisos) console.log(`   - ${a.caja}: ${a.aviso}`);
  }
}

main()
  .catch((err: unknown) => {
    const mensaje = err instanceof SmartOltError ? err.message : describirErrorDb(err);
    console.error('❌ Falló la sincronización:', mensaje);
    process.exitCode = 1;
  })
  .finally(cerrarPool);