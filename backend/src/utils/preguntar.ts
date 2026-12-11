// archivo: backend/src/utils/preguntar.ts
// Preguntas por consola para scripts. La contraseña se escribe SIN mostrarse en pantalla.
import { createInterface } from 'node:readline';

export function preguntar(texto: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(texto, (r) => { rl.close(); resolve(r.trim()); }));
}

/** Como `preguntar`, pero muestra * en vez de las letras (no queda en pantalla ni en el historial). */
export function preguntarOculto(texto: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let ocultar = false;

  // Truco conocido de readline: interceptamos lo que se iba a mostrar en pantalla
  (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
    if (!ocultar) process.stdout.write(s);
    else if (s.includes('\n') || s.includes('\r')) process.stdout.write('\n');
    else process.stdout.write('*'.repeat(s.length));
  };

  return new Promise((resolve) => {
    rl.question(texto, (r) => { rl.close(); resolve(r); });
    ocultar = true; // a partir de aquí, lo que se escriba ya no se ve
  });
}