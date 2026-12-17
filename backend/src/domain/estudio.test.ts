// archivo: backend/src/domain/estudio.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { armarEstudio, type FilaEstudio } from './estudio.js';

const OPCIONES = { desde: '2026-11-18', minimoRevisiones: 3 };

function fila(contrato: string, cambios: Partial<FilaEstudio> = {}): FilaEstudio {
  return {
    contrato,
    revisiones: 0,
    ultimaRevision: null,
    totalAtenciones: 2,
    atencionMasAntigua: '2024-01-10',
    minimaDbm: -20,
    promedioDbm: -20,
    diasMala: 0,
    diasRegular: 0,
    diasConPotencia: 30,
    ...cambios,
  };
}

describe('armarEstudio', () => {
  it('piden mucho: 3 o más revisiones, el que más pide primero', () => {
    const { pidenMucho } = armarEstudio(
      [fila('100', { revisiones: 3 }), fila('200', { revisiones: 5 }), fila('300', { revisiones: 2 })],
      OPCIONES,
    );
    assert.deepEqual(pidenMucho.map((c) => c.contrato), ['200', '100']);
  });

  it('preventivo: al menos un día malo y menos de 3 revisiones, el más días malo primero', () => {
    const { preventivo } = armarEstudio(
      [
        fila('100', { diasMala: 2, minimaDbm: -29 }),
        fila('200', { diasMala: 20, minimaDbm: -28.5 }),
        fila('300', { diasMala: 2, minimaDbm: -31 }), // empata en días con 100: gana la peor potencia
        fila('400', { diasMala: 5, revisiones: 1 }), // pidió una vez: sigue siendo preventivo
      ],
      OPCIONES,
    );
    assert.deepEqual(preventivo.map((c) => c.contrato), ['200', '400', '300', '100']);
  });

  it('3 revisiones Y potencia mala → solo en "piden mucho", nunca en las dos', () => {
    const { pidenMucho, preventivo } = armarEstudio([fila('100', { revisiones: 3, diasMala: 10 })], OPCIONES);
    assert.equal(pidenMucho.length, 1);
    assert.equal(preventivo.length, 0);
  });

  it('potencia buena y pocas revisiones → en ninguna lista', () => {
    const { pidenMucho, preventivo } = armarEstudio([fila('100', { revisiones: 1 })], OPCIONES);
    assert.equal(pidenMucho.length + preventivo.length, 0);
  });

  it('"10+": 10 atenciones guardadas y la más antigua dentro de la ventana', () => {
    const { pidenMucho } = armarEstudio(
      [
        fila('100', { revisiones: 10, totalAtenciones: 10, atencionMasAntigua: '2026-11-20' }),
        fila('200', { revisiones: 4, totalAtenciones: 10, atencionMasAntigua: '2025-03-01' }),
      ],
      OPCIONES,
    );
    assert.equal(pidenMucho.find((c) => c.contrato === '100')?.puedeHaberMas, true);
    assert.equal(pidenMucho.find((c) => c.contrato === '200')?.puedeHaberMas, false);
  });
});