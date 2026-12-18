// archivo: backend/src/middlewares/permisos.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';
import { PERMISOS, permisosDe, tienePermiso, type Permiso } from '../auth/permisos.js';
import { HttpError } from '../utils/httpError.js';
import type { Autenticado } from './autenticacion.js';
import { requierePermiso } from './permisos.js';

function persona(rol: 'TECNICO' | 'ADMIN'): Autenticado {
    return { tipo: 'usuario', usuario: { id: 1, usuario: 'prueba', nombre: 'Prueba', rol, debeCambiarClave: false } };
}

/** Ejecuta el middleware con una petición falsa y cuenta qué pasó. */
function ejecutar(permiso: Permiso, autenticado?: Autenticado) {
  const req = { autenticado } as Request;
  let continuo = false;
  try {
    requierePermiso(permiso)(req, {} as Response, () => {
      continuo = true;
    });
    return { continuo, estado: null };
  } catch (err) {
    if (err instanceof HttpError) return { continuo, estado: err.statusCode };
    throw err;
  }
}

describe('tabla de permisos', () => {
  it('el técnico ve el mapa y verifica cajas, pero NO el estudio', () => {
    assert.deepEqual(permisosDe('TECNICO'), ['VER_MAPA', 'VERIFICAR_CAJA']);
  });

  it('el admin tiene todos los permisos', () => {
    for (const permiso of Object.keys(PERMISOS) as Permiso[]) {
      assert.equal(tienePermiso('ADMIN', permiso), true, permiso);
    }
  });

  it('el token de sistema NO ve el estudio (mínimo privilegio)', () => {
    assert.equal(tienePermiso('SISTEMA', 'VER_ESTUDIO'), false);
  });
});

describe('requierePermiso', () => {
  it('admin en el estudio → pasa', () => {
    assert.deepEqual(ejecutar('VER_ESTUDIO', persona('ADMIN')), { continuo: true, estado: null });
  });

  it('técnico en el estudio → 403 (sabemos quién es, pero no puede)', () => {
    assert.deepEqual(ejecutar('VER_ESTUDIO', persona('TECNICO')), { continuo: false, estado: 403 });
  });

  it('técnico en el mapa → pasa', () => {
    assert.deepEqual(ejecutar('VER_MAPA', persona('TECNICO')), { continuo: true, estado: null });
  });

  it('token de sistema en el estudio → 403', () => {
    assert.deepEqual(ejecutar('VER_ESTUDIO', { tipo: 'sistema' }), { continuo: false, estado: 403 });
  });

  it('sin autenticar (middleware mal ordenado) → 401, nunca deja pasar', () => {
    assert.deepEqual(ejecutar('VER_MAPA', undefined), { continuo: false, estado: 401 });
  });
});