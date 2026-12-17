// archivo: backend/src/domain/atenciones.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  contarRevisiones,
  cuentaComoRevision,
  enmascararObservacion,
  esEstadoDesconocido,
  esRevision,
  inicioVentana,
  normalizarTipo,
} from './atenciones.js';

describe('normalizarTipo y esRevision', () => {
  it('quita el consecutivo "N° 69709 -"', () => {
    assert.equal(normalizarTipo('N° 69709 - REVISION TV DIGITAL'), 'REVISION TV DIGITAL');
  });
  it('tildes, minúsculas y espacios de más no cambian el resultado', () => {
    assert.equal(esRevision('N° 1 -  Revisión   tv digital '), true);
  });
  it('revisión de telecomunicaciones cuenta', () => {
    assert.equal(esRevision('N° 555 - REVISION TELECOMUNICACIONES Y TELEMATICOS'), true);
  });
  it('un traslado NO cuenta', () => {
    assert.equal(esRevision('N° 777 - TRASLADO'), false);
  });
});

describe('estados de la atención (lista blanca)', () => {
  const tipo = 'N° 1 - REVISION TV DIGITAL';
  it('REGISTRADA, ASIGNADA, EJECUTADA y DESCARGADA cuentan (sin importar mayúsculas)', () => {
    assert.equal(cuentaComoRevision({ tipo, estado: 'REGISTRADA' }), true);
    assert.equal(cuentaComoRevision({ tipo, estado: 'asignada' }), true);
    assert.equal(cuentaComoRevision({ tipo, estado: 'EJECUTADA' }), true);
    assert.equal(cuentaComoRevision({ tipo, estado: 'DESCARGADA' }), true);
  });
  it('ANULADA NO cuenta y es un estado conocido', () => {
    assert.equal(cuentaComoRevision({ tipo, estado: 'ANULADA' }), false);
    assert.equal(esEstadoDesconocido('ANULADA'), false);
  });
  it('un estado nuevo NO cuenta y se marca como desconocido', () => {
    assert.equal(cuentaComoRevision({ tipo, estado: 'CANCELADA' }), false);
    assert.equal(esEstadoDesconocido('CANCELADA'), true);
  });
});

describe('enmascararObservacion (para lo que sale del sistema)', () => {
  it('tapa celulares, aunque haya dos seguidos', () => {
    assert.equal(
      enmascararObservacion('reporta sin señal. cel: 3000000000 y 3111111111 llamar antes'),
      'reporta sin señal. cel: *** y *** llamar antes',
    );
  });
  it('tapa celulares con espacios o guiones', () => {
    assert.equal(enmascararObservacion('llamar al 300 000 0000'), 'llamar al ***');
    assert.equal(enmascararObservacion('fijo 604-000-0000'), 'fijo ***');
  });
  it('tapa correos', () => {
    assert.equal(enmascararObservacion('enviar a cliente@correo.com'), 'enviar a ***');
  });
  it('deja números cortos (direcciones, cantidades)', () => {
    assert.equal(enmascararObservacion('calle 30 # 12-45, 2 decos'), 'calle 30 # 12-45, 2 decos');
  });
  it('vacío o null → null', () => {
    assert.equal(enmascararObservacion(''), null);
    assert.equal(enmascararObservacion(null), null);
  });
});

describe('contarRevisiones (ventana de 30 días)', () => {
  const HOY = '2026-12-17';
  const revision = (fecha: string, estado = 'REGISTRADA') => ({ tipo: 'N° 1 - REVISION TV DIGITAL', estado, fecha });
  const traslado = (fecha: string) => ({ tipo: 'N° 2 - TRASLADO', estado: 'EJECUTADA', fecha });

  it('la ventana arranca 29 días antes de hoy (hoy es el día 1)', () => {
    assert.equal(inicioVentana(HOY, 30), '2026-11-18');
  });

  it('cuenta solo revisiones válidas dentro de la ventana', () => {
    const r = contarRevisiones(
      [
        revision('2026-12-17'),
        revision('2026-11-18', 'EJECUTADA'),
        revision('2026-11-17'), // fuera de la ventana
        revision('2026-12-05', 'ANULADA'), // anulada
        traslado('2026-12-10'), // no es revisión
      ],
      HOY,
    );
    assert.equal(r.cantidad, 2);
    assert.equal(r.puedeHaberMas, false);
  });

  it('10 atenciones y la más vieja fuera de la ventana → conteo exacto', () => {
    const lista = [...Array.from({ length: 9 }, () => revision('2026-12-15')), revision('2026-10-01')];
    const r = contarRevisiones(lista, HOY);
    assert.equal(r.cantidad, 9);
    assert.equal(r.puedeHaberMas, false);
  });

  it('10 atenciones, todas dentro de la ventana → "10+" (puede haber más)', () => {
    const lista = Array.from({ length: 10 }, () => revision('2026-12-01'));
    const r = contarRevisiones(lista, HOY);
    assert.equal(r.cantidad, 10);
    assert.equal(r.puedeHaberMas, true);
  });
});