// archivo: backend/src/scripts/crear-usuario.ts
// Crea un usuario de la plataforma. La contraseña se pide sin mostrarse (nunca va en el comando).
// Uso: npm run crear:usuario -- --usuario sebastian --nombre "Sebastián" --rol ADMIN
import { parseArgs } from 'node:util';
import { cerrarPool, describirErrorDb, obtenerPool } from '../db/pool.js';
import { crearUsuario, ROLES, type Rol } from '../db/usuarios.repository.js';
import { crearHuella, LARGO_MINIMO_CONTRASENA, problemaDeContrasena } from '../utils/contrasenas.js';
import { preguntarOculto } from '../utils/preguntar.js';

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      usuario: { type: 'string' },
      nombre: { type: 'string' },
      rol: { type: 'string', default: 'TECNICO' },
    },
  });

  const usuario = (values.usuario ?? '').trim().toLowerCase();
  const nombre = (values.nombre ?? '').trim();
  const rol = values.rol.toUpperCase() as Rol;

  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) {
    throw new Error('--usuario: de 3 a 30 caracteres, solo letras minúsculas, números, punto, guion o guion bajo');
  }
  if (nombre.length < 3) throw new Error('--nombre: escribe el nombre de la persona (entre comillas si tiene espacios)');
  if (!ROLES.includes(rol)) throw new Error(`--rol: debe ser ${ROLES.join(' o ')}`);

  const contrasena = await preguntarOculto(`Contraseña para "${usuario}" (mínimo ${LARGO_MINIMO_CONTRASENA} caracteres, letras y números): `);
  const problema = problemaDeContrasena(contrasena, usuario);
  if (problema) throw new Error(`Contraseña no válida: ${problema}`);

  const repetida = await preguntarOculto('Repite la contraseña: ');
  if (repetida !== contrasena) throw new Error('Las contraseñas no coinciden');

  const id = await crearUsuario(obtenerPool(), { usuario, nombre, rol, contrasenaHash: await crearHuella(contrasena) });
  console.log(`\n✅ Usuario creado: ${usuario} (${nombre}) · rol ${rol} · id ${id}`);
}

main()
  .catch((err: unknown) => {
    // 23505 = valor repetido en una columna única
    const repetido = typeof err === 'object' && err !== null && 'code' in err && err.code === '23505';
    console.error('\n❌', repetido ? 'Ese usuario ya existe' : err instanceof Error && !('code' in err) ? err.message : describirErrorDb(err));
    process.exitCode = 1;
  })
  .finally(cerrarPool);