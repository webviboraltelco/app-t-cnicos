// archivo: backend/src/routes/cajas.routes.ts
import { Router } from 'express';
import { listarCajasController, puertosDeCajaController } from '../controllers/cajas.controller.js';

export const cajasRouter = Router();

cajasRouter.get('/', listarCajasController);
cajasRouter.get('/:id/puertos', puertosDeCajaController);