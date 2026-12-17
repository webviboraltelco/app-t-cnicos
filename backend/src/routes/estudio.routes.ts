// archivo: backend/src/routes/estudio.routes.ts
// Todo el estudio es solo para ADMIN. El permiso va UNA vez, para todo el router:
// una ruta nueva que se agregue aquí queda protegida aunque alguien olvide ponerle permiso.
import { Router } from 'express';
import { detalleContratoController, estudioController } from '../controllers/estudio.controller.js';
import { requierePermiso } from '../middlewares/permisos.js';

export const estudioRouter = Router();

estudioRouter.use(requierePermiso('VER_ESTUDIO'));

estudioRouter.get('/', estudioController);
estudioRouter.get('/contratos/:contrato', detalleContratoController);