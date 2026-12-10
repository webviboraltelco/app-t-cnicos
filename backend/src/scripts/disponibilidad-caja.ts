// archivo: backend/src/scripts/disponibilidad-caja.ts
// Muestra la disponibilidad de UNA caja usando SOLO la base de datos (no consulta ninguna API).
// Uso: npm run disponibilidad:caja -- --caja betania
import { parseArgs } from 'node:util';
import type { EstadoPuerto } from '../domain/clasificacion.js';
import { disponibilidadCaja } from '../domain/disponibilidad.js';
import { buscarCajasPorNombre, contratosGuardados, onusDeCaja } from '../db/disponibilidad.repository.js';
import { cerrarPool, describirErrorDb, obtenerPool } from '../db/pool.js';

const ICONO: Record<EstadoPuerto, string> = {
  LIBRE: '🟢', OCUPADO: '🔵', SUSPENDIDO: '🟡', RECUPERABLE: '🟠', POR_CORREGIR: '🔴', SIN_VERIFICAR: '⚪',
};

/** "hace 12 min", "hace 3 h" */
function hace(fecha: Date | null, ahora: Date): string {
  if (fecha === null) return '';
  const minutos = Math.round((ahora.getTime() - fecha.getTime()) / 60_000);
  return minutos < 60 ? `verificado hace ${minutos} min` : `verificado hace ${Math.round(minutos / 60)} h`;
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { caja: { type: 'string', default: 'betania' } } });
  const pool = obtenerPool();
  const ahora = new Date();

  const cajas = await buscarCajasPorNombre(pool, values.caja);
  if (cajas.length === 0) throw new Error(`No hay ninguna caja vigente llamada "${values.caja}"`);
  if (cajas.length > 1) throw new Error(`Hay ${cajas.length} cajas llamadas "${values.caja}": corregir el nombre en SmartOLT`);
  const caja = cajas[0]!;

  const onus = await onusDeCaja(pool, caja.smartoltId);
  const contratos = await contratosGuardados(pool, onus.flatMap((o) => (o.contrato ? [o.contrato] : [])));
  const d = disponibilidadCaja(caja, onus, contratos, ahora);

  console.log(`\n📦 ${caja.nombre} (id ${caja.smartoltId}) · ${caja.estado} · ${caja.numeroPuertos ?? '?'} puertos\n`);
  if (d.problemaCaja) console.log(`   ⚠️  ${d.problemaCaja}`);

  for (const p of d.puertos) {
    const contratosTxt = p.contratos.length ? ` · contrato ${p.contratos.join(', ')}` : '';
    const edad = hace(p.verificadoEn, ahora);
    console.log(`   ${ICONO[p.estado]} Puerto ${p.numero}: ${p.estado}${contratosTxt}${edad ? ` · ${edad}` : ''}`);
    if (p.estado !== 'LIBRE' && p.estado !== 'OCUPADO') console.log(`        ↳ ${p.motivo}`);
  }

  console.log(`\nLibres: ${d.libres} · Vendibles: ${d.vendibles}`);
  if (caja.estado === 'PLANEADA') console.log('(caja PLANEADA: sus puertos no se ofrecen hasta marcarla INSTALADA en SmartOLT)');
}

main()
  .catch((err: unknown) => {
    console.error('\n❌', err instanceof Error && !('code' in err) ? err.message : describirErrorDb(err));
    process.exitCode = 1;
  })
  .finally(cerrarPool);