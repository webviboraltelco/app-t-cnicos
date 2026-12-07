// archivo: backend/src/scripts/probar-db.ts
import { obtenerPool, cerrarPool, describirErrorDb } from '../db/pool.js';

interface FilaPrueba {
  usuario: string;
  base: string;
  postgis: string;
}

async function main(): Promise<void> {
  const pool = obtenerPool();

  const { rows } = await pool.query<FilaPrueba>(
    'SELECT current_user AS usuario, current_database() AS base, postgis_version() AS postgis',
  );
  const fila = rows[0]!;

  console.log('✅ Node se conectó a Postgres');
  console.log(`   Usuario : ${fila.usuario}`);
  console.log(`   Base    : ${fila.base}`);
  console.log(`   PostGIS : ${fila.postgis}`);
}

main()
  .catch((err: unknown) => {
        console.error('❌ No se pudo conectar a Postgres:', describirErrorDb(err));
    process.exitCode = 1;
  })
  .finally(cerrarPool);