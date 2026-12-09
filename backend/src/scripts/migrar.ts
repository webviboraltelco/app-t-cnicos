// archivo: backend/src/scripts/migrar.ts
import path from 'node:path';
import { runner } from 'node-pg-migrate';
import { configuracionConexion, describirErrorDb } from '../db/pool.js';

// Uso:
//   npm run migrar          → aplica todas las migraciones pendientes
//   npm run migrar -- down  → deshace SOLO la última migración aplicada
const direccion = process.argv[2] === 'down' ? 'down' : 'up';

async function main(): Promise<void> {
  const aplicadas = await runner({
    databaseUrl: configuracionConexion(),
    dir: path.resolve(import.meta.dirname, '../../migrations'),
    migrationsTable: 'pgmigrations', // tabla interna donde se anota qué migraciones ya corrieron
    direction: direccion,
    count: direccion === 'down' ? 1 : Infinity,
    checkOrder: true,                // falla si alguien agrega una migración "en el pasado"
    singleTransaction: true,         // si una falla, se deshacen todas las de esta corrida
    log: () => {},                   // silenciamos el log interno; abajo mostramos nuestro resumen
  });

  if (aplicadas.length === 0) {
    console.log('✅ No hay migraciones pendientes: la base ya está al día.');
    return;
  }

  const verbo = direccion === 'up' ? 'Aplicada' : 'Deshecha';
  for (const m of aplicadas) console.log(`✅ ${verbo}: ${m.name}`);
}

main().catch((err: unknown) => {
  console.error('❌ Falló la migración:', describirErrorDb(err));
  process.exitCode = 1;
});