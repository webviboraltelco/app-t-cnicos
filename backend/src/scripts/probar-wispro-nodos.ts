// archivo: backend/src/scripts/probar-wispro-contratos.ts
// Diagnóstico de SOLO LECTURA de contratos y clientes de Wispro.
// Imprime nombres de campos y CONTEOS. Nunca nombres, cédulas, teléfonos, direcciones, IPs ni MACs.
// Uso: npm run probar:wispro-contratos
import { WisproClient } from '../integrations/wispro/wispro.client.js';
import type { WisproContratoDiagnostico } from '../integrations/wispro/wispro.schemas.js';

const ZONA = { latMin: 5.3, latMax: 6.7, lonMin: -75.7, lonMax: -74.5 };

function ubicacion(c: WisproContratoDiagnostico): string {
  if (c.latitude === null || c.longitude === null) return 'sin coordenadas';
  const dentro =
    c.latitude >= ZONA.latMin && c.latitude <= ZONA.latMax && c.longitude >= ZONA.lonMin && c.longitude <= ZONA.lonMax;
  return dentro ? 'en zona' : 'fuera de zona';
}

function contar(valores: readonly (string | null)[]): Record<string, number> {
  const conteo = new Map<string, number>();
  for (const v of valores) {
    const clave = v ?? '(vacío)';
    conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
  }
  return Object.fromEntries([...conteo].sort((a, b) => b[1] - a[1]));
}

const wispro = WisproClient.desdeEnv();

console.log('\n=== CAMPOS (solo nombres) ===');
console.log('/contracts:', await wispro.camposDe('/contracts'));
console.log('/clients:', await wispro.camposDe('/clients'));

const contratos: WisproContratoDiagnostico[] = [];
for await (const pagina of wispro.listarContratosParaDiagnostico()) contratos.push(...pagina);

console.log('\n=== CONTRATOS ===');
console.log('Total:', contratos.length);
console.log('Por estado:', contar(contratos.map((c) => c.state)));
console.log('Ubicación:', contar(contratos.map(ubicacion)));
// Solo los primeros 8 caracteres del UUID: basta para distinguirlos
console.log(
  'Por servidor (MikroTik/BMU):',
  contar(contratos.map((c) => (c.server_configuration_id ? c.server_configuration_id.slice(0, 8) : null))),
);
console.log('Por nodo (node_name):', contar(contratos.map((c) => c.node_name)));