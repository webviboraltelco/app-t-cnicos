// archivo: backend/src/db/usuarios.repository.ts
// Única capa que escribe SQL de la tabla `usuarios`.
import type pg from 'pg';

type Db = pg.Pool | pg.ClientBase;

export const ROLES = ['TECNICO', 'ADMIN'] as const;
export type Rol = (typeof ROLES)[number];

export interface Usuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  contrasenaHash: string;
  debeCambiarClave: boolean;
  claveTemporalVenceEn: Date | null;
  sesionesValidasDesde: Date;
}

/** Lo que ve el ADMIN en la lista. NUNCA la huella de la contraseña. */
export interface UsuarioListado {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  debeCambiarClave: boolean;
  claveTemporalVenceEn: Date | null;
  ultimoIngresoEn: Date | null;
  creadoEn: Date;
}

interface FilaUsuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  contrasena_hash: string;
  debe_cambiar_clave: boolean;
  clave_temporal_vence_en: Date | null;
  sesiones_validas_desde: Date;
}

const COLUMNAS = `id, usuario, nombre, rol, activo, contrasena_hash,
                  debe_cambiar_clave, clave_temporal_vence_en, sesiones_validas_desde`;

const aUsuario = (f: FilaUsuario): Usuario => ({
  id: f.id,
  usuario: f.usuario,
  nombre: f.nombre,
  rol: f.rol,
  activo: f.activo,
  contrasenaHash: f.contrasena_hash,
  debeCambiarClave: f.debe_cambiar_clave,
  claveTemporalVenceEn: f.clave_temporal_vence_en,
  sesionesValidasDesde: f.sesiones_validas_desde,
});

/** Crea un usuario. Sin temporal (el script crear:usuario) o con temporal (el ADMIN desde la plataforma). */
export async function crearUsuario(
  db: Db,
  datos: { usuario: string; nombre: string; rol: Rol; contrasenaHash: string; claveTemporalVenceEn?: Date | null },
): Promise<number> {
  const venceEn = datos.claveTemporalVenceEn ?? null;
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO usuarios (usuario, nombre, rol, contrasena_hash, debe_cambiar_clave, clave_temporal_vence_en)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [datos.usuario, datos.nombre, datos.rol, datos.contrasenaHash, venceEn !== null, venceEn],
  );
  return rows[0]!.id;
}

/** Busca sin distinguir mayúsculas: "Sebastian" y "sebastian" son el mismo usuario. */
export async function buscarPorUsuario(db: Db, usuario: string): Promise<Usuario | null> {
  const { rows } = await db.query<FilaUsuario>(
    `SELECT ${COLUMNAS} FROM usuarios WHERE lower(usuario) = lower($1)`,
    [usuario],
  );
  return rows[0] ? aUsuario(rows[0]) : null;
}

export async function buscarPorId(db: Db, id: number): Promise<Usuario | null> {
  const { rows } = await db.query<FilaUsuario>(`SELECT ${COLUMNAS} FROM usuarios WHERE id = $1`, [id]);
  return rows[0] ? aUsuario(rows[0]) : null;
}

export async function registrarIngreso(db: Db, id: number): Promise<void> {
  await db.query('UPDATE usuarios SET ultimo_ingreso_en = now() WHERE id = $1', [id]);
}

export async function listarUsuarios(db: Db): Promise<UsuarioListado[]> {
  const { rows } = await db.query<UsuarioListado>(
    `SELECT id, usuario, nombre, rol, activo,
            debe_cambiar_clave       AS "debeCambiarClave",
            clave_temporal_vence_en  AS "claveTemporalVenceEn",
            ultimo_ingreso_en        AS "ultimoIngresoEn",
            creado_en                AS "creadoEn"
       FROM usuarios
      ORDER BY activo DESC, lower(nombre)`,
  );
  return rows;
}

/** Cambia nombre, rol y/o activo. Solo los campos que vengan. */
export async function actualizarUsuario(
  db: Db,
  id: number,
  cambios: { nombre?: string; rol?: Rol; activo?: boolean },
): Promise<void> {
  await db.query(
    `UPDATE usuarios SET
       nombre         = COALESCE($2, nombre),
       rol            = COALESCE($3, rol),
       activo         = COALESCE($4, activo),
       actualizado_en = now()
     WHERE id = $1`,
    [id, cambios.nombre ?? null, cambios.rol ?? null, cambios.activo ?? null],
  );
}

/**
 * Guarda una nueva contraseña y CIERRA todas las sesiones anteriores.
 * venceEn = null → definitiva (la escogió la persona); con fecha → temporal (la puso el ADMIN).
 */
export async function establecerClave(db: Db, id: number, contrasenaHash: string, venceEn: Date | null): Promise<void> {
  await db.query(
    `UPDATE usuarios SET
       contrasena_hash         = $2,
       debe_cambiar_clave      = $3,
       clave_temporal_vence_en = $4,
       sesiones_validas_desde  = now(),
       actualizado_en          = now()
     WHERE id = $1`,
    [id, contrasenaHash, venceEn !== null, venceEn],
  );
}

/**
 * ADMIN activos, BLOQUEANDO sus filas hasta que termine la transacción.
 * Así, si dos ADMIN se quitan el rol mutuamente al mismo tiempo, el segundo espera y ve el cambio del primero.
 */
export async function contarAdminsActivosBloqueando(db: pg.ClientBase): Promise<number> {
  const { rows } = await db.query(`SELECT id FROM usuarios WHERE rol = 'ADMIN' AND activo FOR UPDATE`);
  return rows.length;
}