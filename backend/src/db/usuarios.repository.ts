// archivo: backend/src/db/usuarios.repository.ts
// Única capa que escribe SQL de la tabla `usuarios`.
import type pg from 'pg';

export const ROLES = ['TECNICO', 'ADMIN'] as const;
export type Rol = (typeof ROLES)[number];

export interface Usuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  contrasenaHash: string;
}

interface FilaUsuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  contrasena_hash: string;
}

const aUsuario = (f: FilaUsuario): Usuario => ({
  id: f.id, usuario: f.usuario, nombre: f.nombre, rol: f.rol, activo: f.activo, contrasenaHash: f.contrasena_hash,
});

export async function crearUsuario(
  db: pg.Pool | pg.ClientBase,
  datos: { usuario: string; nombre: string; rol: Rol; contrasenaHash: string },
): Promise<number> {
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO usuarios (usuario, nombre, rol, contrasena_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [datos.usuario, datos.nombre, datos.rol, datos.contrasenaHash],
  );
  return rows[0]!.id;
}

/** Busca sin distinguir mayúsculas: "Sebastian" y "sebastian" son el mismo usuario. */
export async function buscarPorUsuario(db: pg.Pool | pg.ClientBase, usuario: string): Promise<Usuario | null> {
  const { rows } = await db.query<FilaUsuario>(
    `SELECT id, usuario, nombre, rol, activo, contrasena_hash
       FROM usuarios
      WHERE lower(usuario) = lower($1)`,
    [usuario],
  );
  return rows[0] ? aUsuario(rows[0]) : null;
}


export async function buscarPorId(db: pg.Pool | pg.ClientBase, id: number): Promise<Usuario | null> {
  const { rows } = await db.query<FilaUsuario>(
    `SELECT id, usuario, nombre, rol, activo, contrasena_hash
       FROM usuarios
      WHERE id = $1`,
    [id],
  );
  return rows[0] ? aUsuario(rows[0]) : null;
}

export async function registrarIngreso(db: pg.Pool | pg.ClientBase, id: number): Promise<void> {
  await db.query('UPDATE usuarios SET ultimo_ingreso_en = now() WHERE id = $1', [id]);
}