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

const clientes: { id: string; zone_name: string | null; custom_id: string | null }[] = [];
for await (const pagina of wispro.listarClientesParaDiagnostico()) clientes.push(...pagina);
const zonaDeCliente = new Map(clientes.map((c) => [c.id, c.zone_name]));

console.log('\n=== ZONAS (clientes) ===');
console.log('Clientes:', clientes.length);
console.log('Por zona:', contar(clientes.map((c) => c.zone_name)));

// ¿Cada servidor corresponde a una zona? Si sí, las zonas son las torres.
const cruce = new Map<string, Map<string, number>>();
for (const c of contratos) {
  const servidor = c.server_configuration_id?.slice(0, 8) ?? '(vacío)';
  const zona = (c.client_id ? zonaDeCliente.get(c.client_id) : null) ?? '(sin zona)';
  const zonas = cruce.get(servidor) ?? new Map<string, number>();
  zonas.set(zona, (zonas.get(zona) ?? 0) + 1);
  cruce.set(servidor, zonas);
}
console.log('\n=== CONTRATOS POR SERVIDOR → ZONA ===');
for (const [servidor, zonas] of cruce) {
  console.log(servidor, Object.fromEntries([...zonas].sort((a, b) => b[1] - a[1])));
}