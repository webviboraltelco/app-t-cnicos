// archivo: backend/src/server.ts
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { cerrarPool } from './db/pool.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`🚀 API escuchando en http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

function shutdown(signal: string) {
  logger.info(`${signal} recibido, cerrando el servidor...`);
  server.close(async () => {
    await cerrarPool(); // devolver las conexiones a Postgres
    logger.info('Servidor cerrado');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));