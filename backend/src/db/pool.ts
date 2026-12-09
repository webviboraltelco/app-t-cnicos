// archivo: backend/src/db/pool.ts
import pg from 'pg';
import { env } from '../config/env.js';

let pool: pg.Pool | null = null;

/**
 * Datos de conexión a Postgres tomados del .env.
 * La usan el pool (app y batch) y el script de migraciones: una sola fuente de verdad.
 */
export function configuracionConexion(): pg.ClientConfig {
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

  return {
    host: POSTGRES_HOST,
    port: POSTGRES_PORT,
    user: POSTGRES_USER,
    password: POSTGRES_PASSWORD,
    database: POSTGRES_DB,
    connectionTimeoutMillis: 5_000,         // si en 5s no conecta, falla (no se queda colgado)
    application_name: 'plataforma-tecnica', // aparece en Postgres: sabes quién está conectado
  };
}

/**
 * Devuelve el pool de conexiones a Postgres.
 * Se crea la primera vez que alguien lo pide y luego se reutiliza.
 */
export function obtenerPool(): pg.Pool {
  if (pool) return pool;

  pool = new pg.Pool({
    ...configuracionConexion(),
    max: 10,                   // máximo de conexiones abiertas a la vez
    idleTimeoutMillis: 30_000, // cierra conexiones que lleven 30s sin uso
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

// Códigos frecuentes: los de Node (red) y los de Postgres (SQLSTATE)
const MENSAJES_ERROR = new Map<string, string>([
  ['ECONNREFUSED', 'Postgres no está escuchando. ¿Está prendido el contenedor? (docker compose ps)'],
  ['ETIMEDOUT', 'Postgres no respondió a tiempo. ¿Host o firewall correctos?'],
  ['ENOTFOUND', 'No se encontró el host. Revisa POSTGRES_HOST en .env'],
  ['28P01', 'Usuario o contraseña incorrectos. ¿El .env coincide con el que usó Docker al crear la base?'],
  ['3D000', 'La base de datos no existe. Revisa POSTGRES_DB en .env'],
]);

/** Convierte cualquier error de conexión en un texto útil, incluso los AggregateError sin mensaje. */
export function describirErrorDb(err: unknown): string {
  if (err instanceof AggregateError) {
    const partes = err.errors.map(describirErrorDb);
    return [...new Set(partes)].join(' | ');
  }

  if (err instanceof Error) {
    const codigo = (err as { code?: string }).code;
    const explicacion = codigo ? MENSAJES_ERROR.get(codigo) : undefined;
    if (explicacion) return `${explicacion} [${codigo}]`;
    return codigo ? `${err.message} [${codigo}]` : err.message || err.name;
  }

  return String(err);
}