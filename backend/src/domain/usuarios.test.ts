// archivo: backend/src/domain/usuarios.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  claveTemporalVencida,
  problemaCambioUsuario,
  problemaClaveDefinitiva,
  problemaClaveTemporal,
  sesionVigente,
  venceClaveTemporal,
} from './usuarios.js';

describe('contraseñas', () => {
  it('temporal: 8 caracteres bastan', () => assert.equal(problemaClaveTemporal('Viboral1', 'jperez'), null));
  it('temporal: menos de 8 → rechazada', () => assert.notEqual(problemaClaveTemporal('corta', 'jperez'), null));
  it('definitiva: exige 10', () => {
    assert.notEqual(problemaClaveDefinitiva('Viboral12', 'jperez'), null); // 9
    assert.equal(problemaClaveDefinitiva('Viboral123', 'jperez'), null); // 10
  });
  it('nunca igual al usuario (sin importar mayúsculas)', () => {
    assert.notEqual(problemaClaveDefinitiva('Juan.Perez10', 'juan.perez10'), null);
  });
});

describe('vencimiento de la temporal', () => {
  const ahora = new Date('2026-12-18T12:00:00Z');
  it('vence a las 72 h', () => assert.equal(venceClaveTemporal(ahora).toISOString(), '2026-12-21T12:00:00.000Z'));
  it('sin temporal pendiente → nunca vencida', () => {
    assert.equal(claveTemporalVencida({ debeCambiarClave: false, claveTemporalVenceEn: null }, ahora), false);
  });
  it('temporal con 1 h de vida → vigente; pasada la hora → vencida', () => {
    const vence = new Date('2026-12-18T13:00:00Z');
    assert.equal(claveTemporalVencida({ debeCambiarClave: true, claveTemporalVenceEn: vence }, ahora), false);
    assert.equal(claveTemporalVencida({ debeCambiarClave: true, claveTemporalVenceEn: vence }, new Date('2026-12-18T13:00:01Z')), true);
  });
});

describe('sesionVigente', () => {
  const cambio = new Date('2026-12-18T12:00:00.700Z');
  it('sesión creada antes del cambio de contraseña → cerrada', () => {
    assert.equal(sesionVigente(Math.floor(Date.parse('2026-12-18T11:59:59Z') / 1000), cambio), false);
  });
  it('sesión creada en el MISMO segundo del cambio (la del propio cambio) → vigente', () => {
    assert.equal(sesionVigente(Math.floor(Date.parse('2026-12-18T12:00:00Z') / 1000), cambio), true);
  });
});

describe('problemaCambioUsuario', () => {
  const admin = { id: 1, rol: 'ADMIN' as const, activo: true };
  it('nadie se desactiva a sí mismo', () => {
    assert.notEqual(problemaCambioUsuario({ actorId: 1, objetivo: admin, cambios: { activo: false }, adminsActivos: 3 }), null);
  });
  it('nadie se cambia el rol a sí mismo', () => {
    assert.notEqual(problemaCambioUsuario({ actorId: 1, objetivo: admin, cambios: { rol: 'TECNICO' }, adminsActivos: 3 }), null);
  });
  it('quitarle el rol al ÚLTIMO admin activo → rechazado', () => {
    assert.notEqual(problemaCambioUsuario({ actorId: 2, objetivo: admin, cambios: { rol: 'TECNICO' }, adminsActivos: 1 }), null);
  });
  it('con otro admin activo → permitido', () => {
    assert.equal(problemaCambioUsuario({ actorId: 2, objetivo: admin, cambios: { activo: false }, adminsActivos: 2 }), null);
  });
  it('desactivar a un técnico → permitido', () => {
    const tecnico = { id: 5, rol: 'TECNICO' as const, activo: true };
    assert.equal(problemaCambioUsuario({ actorId: 1, objetivo: tecnico, cambios: { activo: false }, adminsActivos: 1 }), null);
  });
});