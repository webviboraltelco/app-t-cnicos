// archivo: backend/src/controllers/cajas.controller.ts
// Traduce HTTP ↔ servicio: valida la entrada, llama al servicio y responde. Sin lógica de negocio.
import type { Request, Response } from 'express';
import { obtenerPool } from '../db/pool.js';
import { cajaIdParamsSchema } from '../schemas/cajas.schemas.js';
import { obtenerCajas, obtenerPuertosDeCaja } from '../services/cajas.service.js';
import { HttpError } from '../utils/httpError.js';
import { buscarCajaPorId } from '../db/disponibilidad.repository.js';
import { colaVerificacion } from '../jobs/cola.js';
import { solicitarVerificacionCaja } from '../services/verificar-caja.service.js';
import { logger } from '../utils/logger.js';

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

export async function verificarCajaController(req: Request, res: Response) {
  const params = cajaIdParamsSchema.safeParse(req.params);
  if (!params.success) throw new HttpError(400, 'El id de la caja debe ser un número entero positivo');
  const { id } = params.data;

  // El 404 va ANTES de encolar: no gastamos consultas a Wispro por una caja que no existe
  if (!(await buscarCajaPorId(obtenerPool(), id))) {
    throw new HttpError(404, `No existe una caja vigente con id ${id}`);
  }

  const resultado = await solicitarVerificacionCaja(id, colaVerificacion);

  switch (resultado.estado) {
    case 'COMPLETADA':
      res.json(resultado);
      return;

    case 'EN_PROCESO':
      res.status(202).json({
        estado: resultado.estado,
        mensaje: 'La verificación sigue en curso. Los puertos se actualizarán en un momento.',
      });
      return;

    case 'RECIENTE':
      // Retry-After es el encabezado estándar para "vuelve en X segundos"
      res.set('Retry-After', String(resultado.reintentarEnSegundos));
      throw new HttpError(429, `Esta caja se verificó hace poco. Intenta de nuevo en ${resultado.reintentarEnSegundos} s.`);

    case 'FALLIDA':
      // El detalle técnico va al log; al técnico le llega un mensaje claro, sin detalles internos
      logger.warn({ cajaId: id, error: resultado.error }, 'Verificar ahora falló');
      throw new HttpError(502, 'No se pudo completar la verificación con Wispro o Scordsoft. Intenta de nuevo en un momento.');
  }
}