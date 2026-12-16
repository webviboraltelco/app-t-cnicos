// archivo: backend/src/domain/potencia.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clasificarLectura, clasificarPotencia, fechaColombia, resumirLecturas } from './potencia.js';

describe('clasificarPotencia (umbrales del equipo técnico)', () => {
  it('mejor que −24 → BUENA', () => {
    assert.equal(clasificarPotencia(-16), 'BUENA');
    assert.equal(clasificarPotencia(-23.9), 'BUENA');
  });
  it('−24,0 exacto → REGULAR', () => assert.equal(clasificarPotencia(-24), 'REGULAR'));
  it('−27,99 → REGULAR', () => assert.equal(clasificarPotencia(-27.99), 'REGULAR'));
  it('−28,0 exacto → MALA', () => assert.equal(clasificarPotencia(-28), 'MALA'));
  it('−31 → MALA', () => assert.equal(clasificarPotencia(-31), 'MALA'));
});

describe('clasificarLectura', () => {
  it('Online con potencia → según los umbrales', () => {
    assert.equal(clasificarLectura('Online', -21.5), 'BUENA');
  });
  it('Online sin potencia → SIN_DATO', () => {
    assert.equal(clasificarLectura('Online', null), 'SIN_DATO');
  });
  it('Power fail con potencia VIEJA → SIN_ENERGIA (la potencia se ignora)', () => {
    assert.equal(clasificarLectura('Power fail', -21), 'SIN_ENERGIA');
  });
  it('LOS con potencia VIEJA → LOS (la potencia se ignora)', () => {
    assert.equal(clasificarLectura('LOS', -22), 'LOS');
  });
  it('Offline → OFFLINE', () => assert.equal(clasificarLectura('Offline', null), 'OFFLINE'));
  it('estado desconocido → SIN_DATO (no adivinamos)', () => {
    assert.equal(clasificarLectura('Algo nuevo', -20), 'SIN_DATO');
  });
});

describe('resumirLecturas', () => {
  it('dos ONU del mismo contrato quedan en UNA sola fila', () => {
    const filas = resumirLecturas([
      { contrato: '44942', estadoOptico: 'Online', senalRx: -21 },
      { contrato: '44942', estadoOptico: 'Online', senalRx: -26 },
    ]);
    assert.equal(filas.length, 1);
    assert.deepEqual(filas[0], {
      contrato: '44942', minima: -26, maxima: -21, suma: -47, conPotencia: 2,
      buenas: 1, regulares: 1, malas: 0, los: 0, sinEnergia: 0, offline: 0, sinDato: 0,
    });
  });

  it('la potencia vieja de una ONU caída NO entra a mínima, máxima ni promedio', () => {
    const [fila] = resumirLecturas([{ contrato: '33926', estadoOptico: 'Power fail', senalRx: -20 }]);
    assert.ok(fila, 'debe haber una fila para el contrato'); // si no hay fila, la prueba falla con este mensaje
    assert.equal(fila.minima, null);
    assert.equal(fila.conPotencia, 0);
    assert.equal(fila.sinEnergia, 1);
  });
  
  it('las ONU sin contrato válido no entran al historial', () => {
    assert.deepEqual(resumirLecturas([{ contrato: null, estadoOptico: 'Online', senalRx: -20 }]), []);
  });
});

describe('fechaColombia', () => {
  it('las 10 p. m. del 16 en Colombia (3 a. m. del 17 en UTC) son el 16', () => {
    assert.equal(fechaColombia(new Date('2026-12-17T03:00:00Z')), '2026-12-16');
  });
  it('el mediodía UTC del 16 es el 16 en Colombia', () => {
    assert.equal(fechaColombia(new Date('2026-12-16T12:00:00Z')), '2026-12-16');
  });
});