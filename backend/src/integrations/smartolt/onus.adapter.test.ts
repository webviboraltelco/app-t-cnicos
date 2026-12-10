// archivo: backend/src/integrations/smartolt/onus.adapter.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { aFechaSmartOlt, aOnuDb, aSenal, indexarCajas } from './onus.adapter.js';
import type { SmartOltOnu } from './smartolt.schemas.js';

/** ONU de betania, puerto 4, tal como llegó en la verificación (contrato inventado). */
const base: SmartOltOnu = {
  unique_external_id: 'HWTC-0001',
  sn: 'HWTC00000001',
  olt_id: '1',
  olt_name: 'VIBORAL1',
  board: '0',
  port: '3',
  onu: '12',
  zone_id: '3',
  zone_name: 'La Campina',
  address: '33926',
  odb_name: 'betania',
  odb_port: '4',
  status: 'Online',
  signal_1490: '-20.97',
  authorization_date: '2026-02-17 14:32:58',
};

const cajas = indexarCajas([
  { smartoltId: 12, nombre: 'betania', numeroPuertos: 8, primerPuerto: 1 },
  { smartoltId: 20, nombre: 'Lote 8', numeroPuertos: 8, primerPuerto: 1 },
  { smartoltId: 21, nombre: 'lote 8 ', numeroPuertos: 8, primerPuerto: 1 }, // mismo nombre normalizado
]);

/** Atajo: traduce y exige que haya salido bien. */
function traducir(cambios: Partial<SmartOltOnu> = {}) {
  const r = aOnuDb({ ...base, ...cambios }, cajas);
  assert.equal(r.ok, true);
  if (!r.ok) throw new Error('no debería pasar');
  return r.onu;
}

describe('aOnuDb', () => {
  test('ONU de betania → caja 12, puerto 4, sin problema', () => {
    const onu = traducir();
    assert.equal(onu.cajaSmartoltId, 12);
    assert.equal(onu.puerto, 4);
    assert.equal(onu.problemaCaja, null);
    assert.equal(onu.contrato, '33926');
    assert.equal(onu.senalRx, -20.97);
    assert.equal(onu.tarjeta, 0);
  });

  test('el nombre de la caja no distingue mayúsculas ni espacios', () => {
    assert.equal(traducir({ odb_name: '  BETANIA ' }).cajaSmartoltId, 12);
  });

  test('sin caja asignada → SIN_CAJA', () => {
    const onu = traducir({ odb_name: '', odb_port: '' });
    assert.equal(onu.problemaCaja, 'SIN_CAJA');
    assert.equal(onu.cajaSmartoltId, null);
  });

  test('caja que no existe → CAJA_NO_ENCONTRADA (la ONU se guarda igual)', () => {
    const onu = traducir({ odb_name: 'caja fantasma' });
    assert.equal(onu.problemaCaja, 'CAJA_NO_ENCONTRADA');
    assert.equal(onu.odbNombre, 'caja fantasma');
  });

  test('dos cajas con el mismo nombre → CAJA_AMBIGUA, sin adivinar', () => {
    const onu = traducir({ odb_name: 'lote 8' });
    assert.equal(onu.problemaCaja, 'CAJA_AMBIGUA');
    assert.equal(onu.cajaSmartoltId, null);
  });

  test('puerto 12 en caja de 8 → PUERTO_INVALIDO, conserva caja y puerto para el reporte', () => {
    const onu = traducir({ odb_port: '12' });
    assert.equal(onu.problemaCaja, 'PUERTO_INVALIDO');
    assert.equal(onu.cajaSmartoltId, 12);
    assert.equal(onu.puerto, 12);
  });

  test('caja asignada pero sin puerto → PUERTO_INVALIDO', () => {
    assert.equal(traducir({ odb_port: '' }).problemaCaja, 'PUERTO_INVALIDO');
  });

  test('contrato mal escrito → contrato vacío, la ONU se guarda igual', () => {
    assert.equal(traducir({ address: '3S210' }).contrato, null);
  });

  test('sin serial → no se guarda', () => {
    assert.equal(aOnuDb({ ...base, sn: '' }, cajas).ok, false);
  });
});

describe('aSenal', () => {
  test('convierte los formatos que manda SmartOLT', () => {
    assert.equal(aSenal('-22'), -22);
    assert.equal(aSenal('-20.97'), -20.97);
  });

  test('vacío o imposible → null', () => {
    assert.equal(aSenal(''), null);
    assert.equal(aSenal('abc'), null);
    assert.equal(aSenal('-999'), null);
  });
});

describe('aFechaSmartOlt', () => {
  test('la hora de SmartOLT es hora Colombia: 14:32 en Colombia = 19:32 UTC', () => {
    assert.equal(aFechaSmartOlt('2026-02-17 14:32:58')?.toISOString(), '2026-02-17T19:32:58.000Z');
  });

  test('formato desconocido → null', () => {
    assert.equal(aFechaSmartOlt(''), null);
    assert.equal(aFechaSmartOlt('17/02/2026'), null);
  });
});