// archivo: backend/src/domain/sincronizacion-cajas.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectarCambios, distanciaMetros, evaluarFusible, type CajaAnterior } from './sincronizacion-cajas.js';
import type { CajaDb } from '../integrations/smartolt/cajas.adapter.js';

const ahora: CajaDb = {
  smartoltId: 12, nombre: 'betania', numeroPuertos: 8, primerPuerto: 1, zona: 'La Campina',
  lat: 6.0805, lon: -75.3349, nota: null, estado: 'INSTALADA',
};

const antes: CajaAnterior = { nombre: 'betania', estado: 'INSTALADA', lat: 6.0805, lon: -75.3349, eliminada: false };

describe('detectarCambios', () => {
  test('no existía → CREADA', () => {
    assert.deepEqual(detectarCambios(undefined, ahora), ['CREADA']);
  });

  test('todo igual → sin cambios', () => {
    assert.deepEqual(detectarCambios(antes, ahora), []);
  });

  test('cambió el nombre → RENOMBRADA', () => {
    assert.deepEqual(detectarCambios({ ...antes, nombre: '5_Splitter_campina_lote_8' }, ahora), ['RENOMBRADA']);
  });

  test('se movió 1 metro (ruido del GPS) → sin cambios', () => {
    assert.deepEqual(detectarCambios({ ...antes, lat: 6.080509 }, ahora), []);
  });

  test('se movió unos 50 metros → MOVIDA', () => {
    assert.deepEqual(detectarCambios({ ...antes, lat: 6.0810 }, ahora), ['MOVIDA']);
  });

  test('no tenía punto y ahora sí (corrigieron el GPS) → MOVIDA', () => {
    assert.deepEqual(detectarCambios({ ...antes, lat: null, lon: null }, ahora), ['MOVIDA']);
  });

  test('de PLANEADA a INSTALADA → INSTALADA', () => {
    assert.deepEqual(detectarCambios({ ...antes, estado: 'PLANEADA' }, ahora), ['INSTALADA']);
  });

  test('estaba eliminada y volvió, con otro nombre → REAPARECIO y RENOMBRADA', () => {
    assert.deepEqual(detectarCambios({ ...antes, eliminada: true, nombre: 'vieja' }, ahora), ['REAPARECIO', 'RENOMBRADA']);
  });
});

describe('distanciaMetros', () => {
  test('0,001 grados de latitud son unos 111 metros', () => {
    const d = distanciaMetros(6.08, -75.33, 6.081, -75.33);
    assert.ok(d > 110 && d < 112, `dio ${d}`);
  });
});

describe('evaluarFusible', () => {
  test('primera sincronización (tabla vacía) → seguro', () => {
    assert.deepEqual(evaluarFusible(0, 73), { seguro: true });
  });

  test('llegan 72 de 73 (borraron una) → seguro', () => {
    assert.deepEqual(evaluarFusible(73, 72), { seguro: true });
  });

  test('llegan 0 de 73 → NO seguro', () => {
    assert.equal(evaluarFusible(73, 0).seguro, false);
  });

  test('llegan 5 de 73 → NO seguro', () => {
    assert.equal(evaluarFusible(73, 5).seguro, false);
  });
});