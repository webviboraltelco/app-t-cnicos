// archivo: backend/src/routes/cajas.routes.ts
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requierePermiso } from '../middlewares/permisos.js';
import {
  listarCajasController,
  puertosDeCajaController,
  verificarCajaController,
} from '../controllers/cajas.controller.js';

export const cajasRouter = Router();

/**
 * Máximo 10 "Verificar ahora" por minuto por cliente (sobre todas las cajas).
 * Protege a Wispro/Scordsoft de clics repetidos o de un script que se quede en un ciclo.
 */
const limiteVerificaciones = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiadas verificaciones seguidas. Espera un minuto e intenta de nuevo.' },
});

cajasRouter.get('/', requierePermiso('VER_MAPA'), listarCajasController);
cajasRouter.get('/:id/puertos', requierePermiso('VER_MAPA'), puertosDeCajaController);
cajasRouter.post('/:id/verificar', requierePermiso('VERIFICAR_CAJA'), limiteVerificaciones, verificarCajaController);