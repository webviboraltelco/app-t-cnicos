// archivo: backend/src/domain/clasificacion.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificarPuerto, type DatosPuerto } from './clasificacion.js';

/** Un puerto "normal" de base; cada prueba cambia solo lo que le interesa. */
const base: DatosPuerto = { tieneOnu: true, contratoValido: true, wispro: 'HABILITADO', scordsoft: ['ACTIVO'] };

describe('clasificarPuerto', () => {
  test('sin ONU → LIBRE', () => {
    assert.equal(clasificarPuerto({ ...base, tieneOnu: false }).estado, 'LIBRE');
  });

  test('contrato mal escrito → POR_CORREGIR', () => {
    assert.equal(clasificarPuerto({ ...base, contratoValido: false }).estado, 'POR_CORREGIR');
  });

  test('los 3 sistemas coinciden → OCUPADO', () => {
    assert.equal(clasificarPuerto(base).estado, 'OCUPADO');
  });

  test('moroso: Wispro deshabilitado + Scordsoft CORTADO → SUSPENDIDO', () => {
    assert.equal(clasificarPuerto({ ...base, wispro: 'DESHABILITADO', scordsoft: ['CORTADO'] }).estado, 'SUSPENDIDO');
  });

  test('retirado y borrado de Wispro → RECUPERABLE', () => {
    assert.equal(clasificarPuerto({ ...base, wispro: 'NO_EXISTE', scordsoft: ['RETIRADO'] }).estado, 'RECUPERABLE');
  });

  test('Scordsoft no respondió → SIN_VERIFICAR', () => {
    assert.equal(clasificarPuerto({ ...base, scordsoft: null }).estado, 'SIN_VERIFICAR');
  });

   test('estado desconocido en Scordsoft → POR_CORREGIR con el estado en el motivo', () => {
    const r = clasificarPuerto({ ...base, scordsoft: ['POR REINSTALAR'] });
    assert.equal(r.estado, 'POR_CORREGIR');
    assert.match(r.motivo, /POR REINSTALAR/);
  });

  test('Wispro inconsistente → POR_CORREGIR', () => {
    assert.equal(clasificarPuerto({ ...base, wispro: 'INCONSISTENTE' }).estado, 'POR_CORREGIR');
  });

  test.todo('período de gracia de 24 h para las contradicciones (requiere base de datos)');
});