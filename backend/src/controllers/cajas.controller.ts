// archivo: backend/src/controllers/cajas.controller.ts
// Traduce HTTP ↔ servicio: valida la entrada, llama al servicio y responde. Sin lógica de negocio.
import type { Request, Response } from 'express';
import { obtenerPool } from '../db/pool.js';
import { cajaIdParamsSchema } from '../schemas/cajas.schemas.js';
import { obtenerCajas, obtenerPuertosDeCaja } from '../services/cajas.service.js';
import { HttpError } from '../utils/httpError.js';

export async function listarCajasController(_req: Request, res: Response) {
  res.json(await obtenerCajas(obtenerPool()));
}

export async function puertosDeCajaController(req: Request, res: Response) {
  const params = cajaIdParamsSchema.safeParse(req.params);
  if (!params.success) throw new HttpError(400, 'El id de la caja debe ser un número entero positivo');

  const resultado = await obtenerPuertosDeCaja(obtenerPool(), params.data.id);
  if (!resultado) throw new HttpError(404, `No existe una caja vigente con id ${params.data.id}`);

  res.json(resultado);
}