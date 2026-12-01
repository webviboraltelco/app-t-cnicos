// archivo: backend/src/integrations/wispro/wispro.adapter.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { aEstadoWispro } from './wispro.adapter.js';
import type { WisproContrato } from './wispro.schemas.js';

/** Crea un contrato de prueba con el estado que le pidamos (datos inventados). */
function contrato(state: string): WisproContrato {
  return {
    id: 'uuid-de-prueba', public_id: 1, client_id: null, state,
    latitude: null, longitude: null, nap_id: null, nap_name: null,
    olt_id: null, ont_serial_number: null, updated_at: null,
  };
}

describe('aEstadoWispro', () => {
  test('enabled → HABILITADO', () => {
    assert.equal(aEstadoWispro([contrato('enabled')]), 'HABILITADO');
  });

  test('disabled → DESHABILITADO', () => {
    assert.equal(aEstadoWispro([contrato('disabled')]), 'DESHABILITADO');
  });

  test('sin contratos → NO_EXISTE', () => {
    assert.equal(aEstadoWispro([]), 'NO_EXISTE');
  });

  test('degraded → INCONSISTENTE', () => {
    assert.equal(aEstadoWispro([contrato('degraded')]), 'INCONSISTENTE');
  });
});
