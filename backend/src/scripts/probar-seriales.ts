// archivo: backend/src/scripts/probar-seriales.ts
// Diagnóstico de SOLO LECTURA: ¿Wispro conoce el serial de las ONU que en SmartOLT no tienen contrato?
// Imprime SOLO CONTEOS. Nunca seriales, contratos ni datos de clientes.
// Uso: npm run probar:seriales
import { cerrarPool, obtenerPool } from '../db/pool.js';
import { normalizarContrato } from '../domain/contrato.js';
import { WisproClient } from '../integrations/wispro/wispro.client.js';

/** "hwtc-1234 abcd" → "HWTC1234ABCD": cada sistema puede escribir el serial distinto. */
function normalizarSerial(serial: string | null): string | null {
  if (!serial) return null;
  const limpio = serial.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return limpio === '' ? null : limpio;
}

const wispro = WisproClient.desdeEnv();

try {
  // 1. Wispro: clientes (para el número de contrato) y contratos (para el serial)
  const contratoDeCliente = new Map<string, string | null>();
  for await (const pagina of wispro.listarClientesParaDiagnostico()) {
    for (const c of pagina) contratoDeCliente.set(c.id, normalizarContrato(c.custom_id));
  }

  let totalContratosWispro = 0;
  let conSerial = 0;
  let conNap = 0;
  let serialesRepetidos = 0;
  // serial → número de contrato (null = el serial está, pero el cliente no tiene número de contrato)
  const contratoPorSerial = new Map<string, string | null>();

  for await (const pagina of wispro.listarContratosParaDiagnostico()) {
    for (const c of pagina) {
      totalContratosWispro++;
      if (c.nap_name) conNap++;
      const serial = normalizarSerial(c.ont_serial_number);
      if (!serial) continue;
      conSerial++;
      if (contratoPorSerial.has(serial)) serialesRepetidos++;
      contratoPorSerial.set(serial, c.client_id ? (contratoDeCliente.get(c.client_id) ?? null) : null);
    }
  }

  // 2. Nuestra tabla de ONU (SmartOLT): solo las VIGENTES (las eliminadas son equipos que ya se cambiaron)
  const { rows: onus } = await obtenerPool().query<{ sn: string; contrato: string | null }>(
    'SELECT sn, contrato FROM onus WHERE eliminada_en IS NULL',
  );

  let sinContrato = 0;
  let recuperables = 0; // sin contrato en SmartOLT, y Wispro sabe de quién es
  let enWisproSinNumero = 0; // el serial está en Wispro, pero su cliente no tiene número de contrato
  let conContrato = 0;
  let coinciden = 0;
  let difieren = 0;
  let noEstanEnWispro = 0;
  const serialesSmartOlt = new Set<string>();

  for (const o of onus) {
    const serial = normalizarSerial(o.sn);
    if (serial) serialesSmartOlt.add(serial);
    const deWispro = serial ? contratoPorSerial.get(serial) : undefined; // undefined = Wispro no tiene ese serial

    if (!o.contrato) {
      sinContrato++;
      if (deWispro) recuperables++;
      else if (deWispro === null) enWisproSinNumero++;
    } else {
      conContrato++;
      if (deWispro === undefined) noEstanEnWispro++;
      else if (deWispro === o.contrato) coinciden++;
      else difieren++;
    }
  }

  const soloEnWispro = [...contratoPorSerial.keys()].filter((s) => !serialesSmartOlt.has(s)).length;

  console.log('\n=== WISPRO ===');
  console.log('Contratos:', totalContratosWispro);
  console.log('Con serial de ONU:', conSerial);
  console.log('Con nap_name:', conNap);
  console.log('Seriales repetidos (dos contratos con la misma ONU):', serialesRepetidos);

  console.log('\n=== SMARTOLT (tabla onus, solo vigentes) ===');
  console.log('ONU:', onus.length);
  console.log('Sin contrato válido:', sinContrato);
  console.log('  → RECUPERABLES (Wispro sabe de quién es):', recuperables);
  console.log('  → El serial está en Wispro, pero sin número de contrato:', enWisproSinNumero);
  console.log('  → Wispro tampoco las conoce:', sinContrato - recuperables - enWisproSinNumero);
  console.log('Con contrato:', conContrato);
  console.log('  → Coincide con Wispro:', coinciden);
  console.log('  → DIFIERE de Wispro (revisar):', difieren);
  console.log('  → Su serial no está en Wispro:', noEstanEnWispro);

  console.log('\n=== AL REVÉS ===');
  console.log('Seriales en Wispro que no existen en SmartOLT:', soloEnWispro);
} finally {
  await cerrarPool();
}