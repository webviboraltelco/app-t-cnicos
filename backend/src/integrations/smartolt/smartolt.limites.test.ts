// archivo: backend/src/integrations/smartolt/smartolt.limites.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cupoBajo, leerLimites, type ConsumoSmartOlt } from './smartolt.limites.js';

const consumo = (restantes: number | null, limite: number | null): ConsumoSmartOlt => ({
  llamadas: 25,
  restantesEnLaHora: restantes,
  limitePorHora: limite,
});

describe('leerLimites', () => {
  it('lee los encabezados X-RateLimit-* sin importar mayúsculas', () => {
    const h = new Headers({ 'X-RateLimit-Limit': '1000', 'x-ratelimit-remaining': '742' });
    assert.deepEqual(leerLimites(h), { limite: 1000, restantes: 742 });
  });

  it('si SmartOLT no los manda → null (no inventamos)', () => {
    assert.deepEqual(leerLimites(new Headers()), { limite: null, restantes: null });
  });

  it('un valor raro → null', () => {
    assert.deepEqual(leerLimites(new Headers({ 'X-RateLimit-Remaining': 'abc' })).restantes, null);
  });
});

describe('cupoBajo', () => {
  it('quedan 742 de 1.000 (74 %) → no avisa', () => {
    assert.equal(cupoBajo(consumo(742, 1000)), false);
  });

  it('quedan 150 de 1.000 (15 %) → avisa', () => {
    assert.equal(cupoBajo(consumo(150, 1000)), true);
  });

  it('sin datos → no avisa', () => {
    assert.equal(cupoBajo(consumo(null, 1000)), false);
    assert.equal(cupoBajo(consumo(500, null)), false);
  });
});