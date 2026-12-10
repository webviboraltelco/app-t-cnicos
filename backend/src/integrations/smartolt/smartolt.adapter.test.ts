// archivo: backend/src/integrations/smartolt/smartolt.adapter.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { armarPuertos } from './smartolt.adapter.js';
import type { SmartOltOnu, SmartOltSplitter } from './smartolt.schemas.js';

/** Caja de prueba con la capacidad que le pidamos (datos inventados). */
function caja(nrDePuertos: number | null, primerPuerto: number | null = 1): SmartOltSplitter {
  return {
    id: '1', name: 'prueba', latitude: null, longitude: null, external_id: '', zone_id: '', zone_name: '',
    nr_of_ports: nrDePuertos, first_port_number: primerPuerto, note: '',
  };
}

/** ONU de prueba con su contrato y su puerto (datos inventados). */
/** ONU de prueba con su contrato y su puerto (datos inventados). */
function onu(contrato: string, puerto: string): SmartOltOnu {
  return {
    unique_external_id: '', sn: '', olt_id: '', olt_name: '', board: '', port: '', onu: '',
    zone_id: '', zone_name: '', address: contrato, odb_name: 'prueba', odb_port: puerto,
    status: '', signal_1490: '', authorization_date: '',
  };
}

describe('armarPuertos', () => {
  test('betania: 8 puertos, 4 ocupados y 4 libres', () => {
    const r = armarPuertos(caja(8), [onu('33926', '1'), onu('37581', '2'), onu('36039', '3'), onu('44942', '4')]);
    assert.equal(r.puertos.length, 8);
    assert.equal(r.puertos.filter((p) => p.onus.length === 1).length, 4);
    assert.equal(r.puertos.filter((p) => p.onus.length === 0).length, 4);
    assert.deepEqual(r.anomalias, []);
  });

  test('caso A: dos ONU en el mismo puerto quedan juntas en ese puerto', () => {
    const r = armarPuertos(caja(8), [onu('33926', '3'), onu('40125', '3')]);
    assert.equal(r.puertos[2]!.numero, 3);
    assert.equal(r.puertos[2]!.onus.length, 2);
  });

  test('caso B: ONU sin puerto → anomalía SIN_PUERTO', () => {
    const r = armarPuertos(caja(8), [onu('33926', '')]);
    assert.equal(r.anomalias.length, 1);
    assert.equal(r.anomalias[0]!.tipo, 'SIN_PUERTO');
    
  });

  // TODO: caso C → ONU en el puerto 12 de una caja de 8 → anomalía PUERTO_INEXISTENTE

  test('caja que numera desde 0: el puerto 0 existe y el 8 no', () => {
    const r = armarPuertos(caja(8, 0), [onu('33926', '0'), onu('37581', '8')]);
    assert.equal(r.puertos[0]!.onus.length, 1);
    assert.equal(r.anomalias[0]!.tipo, 'PUERTO_INEXISTENTE');
  });

  test('caja sin capacidad → problema de la caja, sin romper', () => {
    const r = armarPuertos(caja(null), [onu('33926', '1')]);
    assert.notEqual(r.problemaCaja, null);
  });

    test('caso C: ONU en el puerto 12 de una caja de 8 → anomalía PUERTO_INEXISTENTE', () => {
    const r = armarPuertos(caja(8), [onu('33926', '12')]);
    assert.equal(r.anomalias.length, 1);
    assert.equal(r.anomalias[0]!.tipo, 'PUERTO_INEXISTENTE');
  });
  
});