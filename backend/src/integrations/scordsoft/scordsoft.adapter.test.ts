// archivo: backend/src/integrations/scordsoft/scordsoft.adapter.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { aEstadosInternet } from './scordsoft.adapter.js';

describe('aEstadosInternet', () => {
  test('contrato 33926: de 5 servicios solo queda el internet', () => {
    const servicios = [
      { idServicio: 1, NombreServicio: 'TELECOMUNICACIONES Y TELEMATICOS', Estado: 'ACTIVO' },
      { idServicio: 2, NombreServicio: 'TV DIGITAL', Estado: 'RETIRADO' },
      { idServicio: 3, NombreServicio: 'ASOCIADO', Estado: 'ACTIVO' },
      { idServicio: 4, NombreServicio: 'EXEQUIAS', Estado: 'RETIRADO' },
      { idServicio: 5, NombreServicio: 'TELECOMUNICACIONES', Estado: 'RETIRADO' },
    ];
    assert.deepEqual(aEstadosInternet(servicios), ['ACTIVO']);
  });

  test('sin servicios → lista vacía', () => {
    assert.deepEqual(aEstadosInternet([]), []);
  });
});