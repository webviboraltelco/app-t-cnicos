// archivo: backend/src/domain/disponibilidad.test.ts
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { disponibilidadCaja, type CajaParaDisponibilidad, type ContratoGuardado } from './disponibilidad.js';

const ahora = new Date('2026-12-10T17:00:00Z');
const haceHoras = (h: number) => new Date(ahora.getTime() - h * 3_600_000);

const betania: CajaParaDisponibilidad = { numeroPuertos: 8, primerPuerto: 1, estado: 'INSTALADA' };

/** Contrato verificado hace 1 hora en los dos sistemas. */
function verificado(wispro: ContratoGuardado['wispro'], scordsoft: string[], horas = 1): ContratoGuardado {
  return { wispro, wisproVerificadoEn: haceHoras(horas), scordsoft, scordsoftVerificadoEn: haceHoras(horas) };
}

const onusBetania = [
  { contrato: '33926', puerto: 1 },
  { contrato: '37581', puerto: 2 },
  { contrato: '36039', puerto: 3 },
  { contrato: '44942', puerto: 4 },
];

const todosActivos = new Map([
  ['33926', verificado('HABILITADO', ['ACTIVO'])],
  ['37581', verificado('HABILITADO', ['ACTIVO'])],
  ['36039', verificado('HABILITADO', ['ACTIVO'])],
  ['44942', verificado('HABILITADO', ['ACTIVO'])],
]);

describe('disponibilidadCaja', () => {
  test('betania: 4 ocupados, 4 libres y 4 vendibles', () => {
    const d = disponibilidadCaja(betania, onusBetania, todosActivos, ahora);
    assert.equal(d.puertos.length, 8);
    assert.deepEqual(d.puertos.map((p) => p.estado), [
      'OCUPADO', 'OCUPADO', 'OCUPADO', 'OCUPADO', 'LIBRE', 'LIBRE', 'LIBRE', 'LIBRE',
    ]);
    assert.equal(d.libres, 4);
    assert.equal(d.vendibles, 4);
  });

  test('caja PLANEADA: tiene puertos libres pero 0 vendibles', () => {
    const d = disponibilidadCaja({ ...betania, estado: 'PLANEADA' }, [], new Map(), ahora);
    assert.equal(d.libres, 8);
    assert.equal(d.vendibles, 0);
  });

  test('la prueba real del 36039: Wispro DESHABILITADO + Scordsoft ACTIVO → SUSPENDIDO', () => {
    const contratos = new Map(todosActivos).set('36039', verificado('DESHABILITADO', ['ACTIVO']));
    const d = disponibilidadCaja(betania, onusBetania, contratos, ahora);
    assert.equal(d.puertos[2]!.estado, 'SUSPENDIDO');
  });

  test('dato de hace 2 h (opción B) → se sigue usando', () => {
    const contratos = new Map([['33926', verificado('HABILITADO', ['ACTIVO'], 2)]]);
    const d = disponibilidadCaja(betania, [{ contrato: '33926', puerto: 1 }], contratos, ahora);
    assert.equal(d.puertos[0]!.estado, 'OCUPADO');
    assert.deepEqual(d.puertos[0]!.verificadoEn, haceHoras(2));
  });

  test('dato de hace 25 h → SIN_VERIFICAR', () => {
    const contratos = new Map([['33926', verificado('HABILITADO', ['ACTIVO'], 25)]]);
    const d = disponibilidadCaja(betania, [{ contrato: '33926', puerto: 1 }], contratos, ahora);
    assert.equal(d.puertos[0]!.estado, 'SIN_VERIFICAR');
    assert.match(d.puertos[0]!.motivo, /24 h/);
  });

  test('Wispro fresco pero Scordsoft vencido → SIN_VERIFICAR', () => {
    const contratos = new Map([['33926', {
      wispro: 'HABILITADO' as const, wisproVerificadoEn: haceHoras(1),
      scordsoft: ['ACTIVO'], scordsoftVerificadoEn: haceHoras(30),
    }]]);
    const d = disponibilidadCaja(betania, [{ contrato: '33926', puerto: 1 }], contratos, ahora);
    assert.equal(d.puertos[0]!.estado, 'SIN_VERIFICAR');
    assert.deepEqual(d.puertos[0]!.verificadoEn, haceHoras(30)); // muestra el dato más viejo
  });

  test('contrato nunca verificado → SIN_VERIFICAR', () => {
    const d = disponibilidadCaja(betania, [{ contrato: '99999', puerto: 1 }], new Map(), ahora);
    assert.equal(d.puertos[0]!.estado, 'SIN_VERIFICAR');
    assert.match(d.puertos[0]!.motivo, /aún no/);
  });

  test('caso A: dos ONU en el mismo puerto → POR_CORREGIR con los dos contratos', () => {
    const d = disponibilidadCaja(betania, [{ contrato: '33926', puerto: 1 }, { contrato: '41689', puerto: 1 }], todosActivos, ahora);
    assert.equal(d.puertos[0]!.estado, 'POR_CORREGIR');
    assert.deepEqual(d.puertos[0]!.contratos, ['33926', '41689']);
  });

  test('caja sin capacidad → problema de la caja, sin puertos', () => {
    const d = disponibilidadCaja({ ...betania, numeroPuertos: null }, [], new Map(), ahora);
    assert.equal(d.puertos.length, 0);
    assert.ok(d.problemaCaja);
  });
});