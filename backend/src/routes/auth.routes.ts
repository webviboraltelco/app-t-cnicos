// archivo: backend/src/routes/auth.routes.ts
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { loginController, logoutController, yoController } from '../controllers/auth.controller.js';
import { requiereAutenticacion } from '../middlewares/autenticacion.js';

/** Máximo 10 intentos FALLIDOS de login cada 15 minutos por dirección IP. */
const limiteLogin = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true, // los ingresos correctos no cuentan
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.' },
});

export const authRouter = Router();

authRouter.post('/login', limiteLogin, loginController);
authRouter.post('/logout', logoutController);
authRouter.get('/yo', requiereAutenticacion, yoController);