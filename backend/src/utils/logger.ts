// archivo: backend/src/utils/logger.ts
import { pino } from 'pino';
import { env, isProduction } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      'password',
      '*.password',
      'token',
      '*.token',
      'apiKey',
      '*.apiKey',
      'headers.authorization',
      'headers.cookie',
      'headers["x-token"]',
      '*.headers.authorization',
      '*.headers.cookie',
      '*.headers["x-token"]',
    ],
    censor: '[OCULTO]',
  },
  ...(isProduction
    ? {}
    : { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }),
});