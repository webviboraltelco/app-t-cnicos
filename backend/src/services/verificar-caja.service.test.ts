// archivo: backend/src/services/verificar-caja.service.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  solicitarVerificacionCaja,
  type ColaVerificacion,
  type ResultadoEspera,
  type ResumenVerificacionCaja,
  type TareaEnCola,
} from './verificar-caja.service.js';

const AHORA = 1_000_000;
const RESUMEN: ResumenVerificacionCaja = { cajaId: 3, total: 4, completos: 4, conError: 0 };

/** Cola falsa: devuelve lo que le digamos y anota cada cosa que le piden. */
function colaFalsa(existente: TareaEnCola | null, espera: ResultadoEspera = { tipo: 'COMPLETADA', resultado: RESUMEN }) {
  const llamadas: string[] = [];
  const cola: ColaVerificacion = {
    async obtener() {
      return existente;
    },
    async eliminar(id) {
      llamadas.push(`eliminar ${id}`);
    },
    async encolar(id, datos) {
      llamadas.push(`encolar ${id} caja=${datos.cajaId}`);
    },
    async esperar(id) {
      llamadas.push(`esperar ${id}`);
      return espera;
    },
  };
  return { cola, llamadas };
}

describe('solicitarVerificacionCaja', () => {
  it('nadie la ha pedido → encola y devuelve el resumen', async () => {
    const { cola, llamadas } = colaFalsa(null);
    const r = await solicitarVerificacionCaja(3, cola, AHORA);
    assert.deepEqual(r, { estado: 'COMPLETADA', resumen: RESUMEN });
    assert.deepEqual(llamadas, ['encolar verificar-caja-3 caja=3', 'esperar verificar-caja-3']);
  });

  it('otro técnico ya la pidió y está en curso → se une, NO encola otra', async () => {
    const { cola, llamadas } = colaFalsa({ estado: 'active', terminadaEn: null });
    const r = await solicitarVerificacionCaja(3, cola, AHORA);
    assert.equal(r.estado, 'COMPLETADA');
    assert.deepEqual(llamadas, ['esperar verificar-caja-3']);
  });

  it('terminó hace 20 s → RECIENTE, faltan 40 s, y no llama a nadie', async () => {
    const { cola, llamadas } = colaFalsa({ estado: 'completed', terminadaEn: AHORA - 20_000 });
    const r = await solicitarVerificacionCaja(3, cola, AHORA);
    assert.deepEqual(r, { estado: 'RECIENTE', reintentarEnSegundos: 40 });
    assert.deepEqual(llamadas, []);
  });

  it('terminó hace 90 s → reemplaza la vieja y verifica de nuevo', async () => {
    const { cola, llamadas } = colaFalsa({ estado: 'completed', terminadaEn: AHORA - 90_000 });
    const r = await solicitarVerificacionCaja(3, cola, AHORA);
    assert.equal(r.estado, 'COMPLETADA');
    assert.deepEqual(llamadas, [
      'eliminar verificar-caja-3',
      'encolar verificar-caja-3 caja=3',
      'esperar verificar-caja-3',
    ]);
  });

  it('la anterior falló → se puede reintentar de inmediato', async () => {
    const { cola, llamadas } = colaFalsa({ estado: 'failed', terminadaEn: AHORA - 5_000 });
    await solicitarVerificacionCaja(3, cola, AHORA);
    assert.equal(llamadas[0], 'eliminar verificar-caja-3');
  });

  it('el worker tarda más de 20 s → EN_PROCESO', async () => {
    const { cola } = colaFalsa(null, { tipo: 'TIEMPO_AGOTADO' });
    assert.deepEqual(await solicitarVerificacionCaja(3, cola, AHORA), { estado: 'EN_PROCESO' });
  });

  it('el worker falla → FALLIDA con el motivo', async () => {
    const { cola } = colaFalsa(null, { tipo: 'FALLIDA', error: 'Wispro no respondió' });
    assert.deepEqual(await solicitarVerificacionCaja(3, cola, AHORA), { estado: 'FALLIDA', error: 'Wispro no respondió' });
  });
});