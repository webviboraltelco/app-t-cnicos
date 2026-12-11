// archivo: backend/src/utils/contrasenas.ts
// Guardar y comprobar contraseñas SIN guardarlas: solo su "huella" con scrypt (incluido en Node).
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/** Costo del cálculo: más alto = más lento para un atacante (y unos ~200 ms para nosotros). */
const PARAMETROS = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 } as const;
const LARGO_HUELLA = 64;
export const LARGO_MINIMO_CONTRASENA = 8;

function scryptAsync(texto: string, sal: Buffer, largo: number, opciones: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(texto, sal, largo, opciones, (err, huella) => (err ? reject(err) : resolve(huella))),
  );
}

/** "MiClave..." → "scrypt$65536$8$1$<sal>$<huella>" (lo único que se guarda en la base). */
export async function crearHuella(contrasena: string): Promise<string> {
  const sal = randomBytes(16); // distinta para cada usuario: dos contraseñas iguales dan huellas distintas
  const huella = await scryptAsync(contrasena, sal, LARGO_HUELLA, PARAMETROS);
  const { N, r, p } = PARAMETROS;
  return ['scrypt', N, r, p, sal.toString('base64'), huella.toString('base64')].join('$');
}

/** ¿La contraseña escrita corresponde a la huella guardada? */
export async function verificarContrasena(contrasena: string, guardada: string): Promise<boolean> {
  const [algoritmo, n, r, p, salB64, huellaB64] = guardada.split('$');
  if (algoritmo !== 'scrypt' || !salB64 || !huellaB64) return false;

  const esperada = Buffer.from(huellaB64, 'base64');
  const calculada = await scryptAsync(contrasena, Buffer.from(salB64, 'base64'), esperada.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: PARAMETROS.maxmem,
  });
  return timingSafeEqual(calculada, esperada); // misma duración acierte o no
}

/** Partes que delatan una contraseña fácil de adivinar (se buscan en cualquier posición). */
const DEMASIADO_COMUNES = ['1234', 'password', 'contrase', 'qwerty', 'viboral'];

/** Devuelve qué tiene de malo la contraseña, o null si sirve. */
export function problemaDeContrasena(contrasena: string, usuario: string): string | null {
  const c = contrasena.toLowerCase();
  if (contrasena.length < LARGO_MINIMO_CONTRASENA) return `Debe tener al menos ${LARGO_MINIMO_CONTRASENA} caracteres`;
  if (!/[a-zA-ZñÑ]/.test(contrasena) || !/\d/.test(contrasena)) return 'Debe combinar letras y números';
  if (/^(.)\1+$/.test(contrasena)) return 'No puede ser el mismo carácter repetido';
  if (DEMASIADO_COMUNES.some((comun) => c.includes(comun))) return 'Es demasiado común: es de las primeras que se prueban';
  if (c.includes(usuario.toLowerCase())) return 'No puede contener el nombre de usuario';
  return null;
}