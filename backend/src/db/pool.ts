// archivo: backend/src/db/pool.ts
import pg from 'pg';
import { env } from '../config/env.js';

let pool: pg.Pool | null = null;

/**
 * Devuelve el pool de conexiones a Postgres.
 * Se crea la primera vez que alguien lo pide y luego se reutiliza.
 */
export function obtenerPool(): pg.Pool {
  if (pool) return pool;

  const { POSTGRES_HOST, POSTGRES_PORT, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } = env;

  // Aquí se exigen las variables que en env.ts quedaron opcionales
  const faltantes = [
    ['POSTGRES_USER', POSTGRES_USER],
    ['POSTGRES_PASSWORD', POSTGRES_PASSWORD],
    ['POSTGRES_DB', POSTGRES_DB],
  ]
    .filter(([, valor]) => !valor)
    .map(([nombre]) => nombre);

  if (faltantes.length > 0) {
    throw new Error(`Faltan variables de Postgres en .env: ${faltantes.join(', ')}`);
  }

  pool = new pg.Pool({
    host: POSTGRES_HOST,
    port: POSTGRES_PORT,
    user: POSTGRES_USER,
    password: POSTGRES_PASSWORD,
    database: POSTGRES_DB,
    max: 10,                         // máximo de conexiones abiertas a la vez
    idleTimeoutMillis: 30_000,       // cierra conexiones que lleven 30s sin uso
    connectionTimeoutMillis: 5_000,  // si en 5s no conecta, falla (no se queda colgado)
    application_name: 'plataforma-tecnica', // aparece en Postgres: sabes quién está conectado
  });

  // Si una conexión inactiva se cae (ej: reiniciaste Docker), sin esto el proceso se cae entero
  pool.on('error', (err) => {
    console.error('⚠️  Error en una conexión inactiva de Postgres:', err.message);
  });

  return pool;
}

/** Cierra todas las conexiones. Llamarlo al terminar scripts o al apagar el servidor. */
export async function cerrarPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}