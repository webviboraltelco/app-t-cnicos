// archivo: backend/src/controllers/estudio.controller.ts
// Valida lo que entra (400) y delega al servicio. El permiso ya lo revisó el router.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { obtenerPool } from '../db/pool.js';
import { contratoParamsSchema, detalleQuerySchema, estudioQuerySchema } from '../schemas/estudio.schemas.js';
import { obtenerDetalleContrato, obtenerEstudio } from '../services/estudio.service.js';

export async function estudioController(req: Request, res: Response) {
  const consulta = estudioQuerySchema.safeParse(req.query);
  if (!consulta.success) {
    res.status(400).json({ error: z.prettifyError(consulta.error) });
    return;
  }
  res.json(await obtenerEstudio(obtenerPool(), consulta.data));
}

export async function detalleContratoController(req: Request, res: Response) {
  const params = contratoParamsSchema.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: z.prettifyError(params.error) });
    return;
  }
  const consulta = detalleQuerySchema.safeParse(req.query);
  if (!consulta.success) {
    res.status(400).json({ error: z.prettifyError(consulta.error) });
    return;
  }

  const detalle = await obtenerDetalleContrato(obtenerPool(), params.data.contrato, consulta.data.dias);
  if (detalle.potenciaDiaria.length === 0 && detalle.atenciones.length === 0) {
    res.status(404).json({ error: 'Ese contrato no tiene datos en el estudio' });
    return;
  }
  res.json(detalle);
}