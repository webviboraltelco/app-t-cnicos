// archivo: backend/src/integrations/smartolt/cajas.adapter.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { aCajaDb, calcularEstado } from './cajas.adapter.js';
import type { SmartOltSplitter } from './smartolt.schemas.js';

/** Una caja "sana" (betania); cada prueba cambia solo lo que le interesa. */
const base: SmartOltSplitter = {
  id: '12',
  name: 'betania',
  latitude: 6.0805,
  longitude: -75.3349,
  external_id: '',
  zone_id: '3',
  zone_name: 'La Campina',
  nr_of_ports: 8,
  first_port_number: 1,
  note: '',
};

describe('aCajaDb', () => {
   test('caja sana → se guarda sin avisos, PLANEADA (la nota no dice INSTALADA)', () => {
    const r = aCajaDb(base);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.deepEqual(r.avisos, []);
    assert.equal(r.caja.smartoltId, 12);
    assert.equal(r.caja.estado, 'PLANEADA');
    assert.equal(r.caja.nota, null);
  });

  test('id que no es número → no se guarda', () => {
    const r = aCajaDb({ ...base, id: 'abc' });
    assert.equal(r.ok, false);
  });

  test('la CAJA del océano (lat 16, lon 8) → se guarda sin punto y con aviso', () => {
    const r = aCajaDb({ ...base, latitude: 16, longitude: 8 });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.deepEqual(r.avisos, ['UBICACION_FUERA_DE_ZONA']);
    assert.equal(r.caja.lat, null);
    assert.equal(r.caja.lon, null);
  });

  test('sin coordenadas → aviso SIN_UBICACION', () => {
    const r = aCajaDb({ ...base, latitude: null, longitude: null });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.deepEqual(r.avisos, ['SIN_UBICACION']);
  });

  test('sin capacidad → aviso SIN_CAPACIDAD', () => {
    const r = aCajaDb({ ...base, nr_of_ports: null });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.deepEqual(r.avisos, ['SIN_CAPACIDAD']);
    assert.equal(r.caja.numeroPuertos, null);
  });

  test('numera desde 0 → primerPuerto 0', () => {
    const r = aCajaDb({ ...base, first_port_number: 0 });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.caja.primerPuerto, 0);
  });
});

describe('calcularEstado', () => {
  test('nota que empieza con INSTALADA → INSTALADA (sin importar mayúsculas ni espacios)', () => {
    assert.equal(calcularEstado('INSTALADA - 2026-12-09'), 'INSTALADA');
    assert.equal(calcularEstado('  instalada'), 'INSTALADA');
  });

  test('nota vacía o sin INSTALADA al inicio → PLANEADA', () => {
    assert.equal(calcularEstado(''), 'PLANEADA');
    assert.equal(calcularEstado('Ubicacion tomada del plano 2015 - verificar GPS en sitio'), 'PLANEADA');
    assert.equal(calcularEstado('PLANEADA - plano 2015'), 'PLANEADA');
  });
});