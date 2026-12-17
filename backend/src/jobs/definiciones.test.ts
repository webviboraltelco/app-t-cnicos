// archivo: backend/src/jobs/definiciones.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FRECUENCIAS_MS, TAREAS, HORARIO_BARRIDO_ATENCIONES, datosVerificarCajaSchema, idTareaVerificarCaja } from './definiciones.js';

describe('definiciones de tareas', () => {
  it('verificar-caja NO tiene reloj: solo corre a pedido', () => {
    assert.equal(TAREAS.VERIFICAR_CAJA in FRECUENCIAS_MS, false);
  });

  it('frecuencias acordadas: red 10 min, contratos 15 min', () => {
    assert.equal(FRECUENCIAS_MS[TAREAS.SINCRONIZAR_RED], 10 * 60_000);
    assert.equal(FRECUENCIAS_MS[TAREAS.VERIFICAR_CONTRATOS], 15 * 60_000);
  });

  it('un id fijo por caja y sin ":"', () => {
    assert.equal(idTareaVerificarCaja(3), 'verificar-caja-3');
    assert.equal(idTareaVerificarCaja(3).includes(':'), false);
  });

  it('acepta un id de caja válido', () => {
    assert.equal(datosVerificarCajaSchema.safeParse({ cajaId: 3 }).success, true);
  });

  it('rechaza datos inválidos', () => {
    const invalidos = [{}, { cajaId: 0 }, { cajaId: -1 }, { cajaId: 1.5 }, { cajaId: '3' }, { cajaId: 3, extra: true }];
    for (const datos of invalidos) {
      assert.equal(datosVerificarCajaSchema.safeParse(datos).success, false, JSON.stringify(datos));
    }
  });

   it('barrido de atenciones: todos los días a las 8 p. m. HORA COLOMBIA (no UTC)', () => {
    assert.equal(HORARIO_BARRIDO_ATENCIONES.pattern, '0 20 * * *');
    assert.equal(HORARIO_BARRIDO_ATENCIONES.tz, 'America/Bogota');
  });
});
