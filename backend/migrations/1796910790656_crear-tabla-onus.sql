-- Up Migration

-- ONU registradas en SmartOLT (copia de solo lectura).
-- Una ONU = un registro en SmartOLT. Si cambian el equipo, es OTRA ONU (la vieja se marca eliminada).
-- El servicio del cliente se sigue por contrato + caja + puerto.
CREATE TABLE onus (
  smartolt_id        text         PRIMARY KEY,
  sn                 text         NOT NULL,
  contrato           text,
  odb_nombre         text,
  caja_smartolt_id   integer      REFERENCES cajas (smartolt_id),
  puerto             smallint     CHECK (puerto >= 0),
  problema_caja      text         CHECK (problema_caja IN ('SIN_CAJA', 'CAJA_NO_ENCONTRADA', 'CAJA_AMBIGUA', 'PUERTO_INVALIDO')),
  olt                text,
  tarjeta            smallint,
  pon                smallint,
  onu_numero         smallint,
  estado_optico      text,
  senal_rx           numeric(5, 2),
  autorizada_en      timestamptz,
  eliminada_en       timestamptz,
  sincronizado_en    timestamptz  NOT NULL,
  creado_en          timestamptz  NOT NULL DEFAULT now(),
  actualizado_en     timestamptz  NOT NULL DEFAULT now()
);

COMMENT ON TABLE  onus               IS 'Copia de solo lectura de las ONU de SmartOLT. Nunca se guarda el nombre del cliente';
COMMENT ON COLUMN onus.contrato      IS 'Solo el número de contrato normalizado (sin el resto del campo address)';
COMMENT ON COLUMN onus.odb_nombre    IS 'Nombre de caja tal como lo trae SmartOLT, para el reporte Por corregir';
COMMENT ON COLUMN onus.problema_caja IS 'NULL = caja y puerto resueltos sin problema';
COMMENT ON COLUMN onus.senal_rx      IS 'Potencia que recibe la ONU (1490 nm), en dBm';

-- "Las ONU de esta caja" (para armar los puertos), solo vigentes
CREATE INDEX onus_caja_idx ON onus (caja_smartolt_id, puerto) WHERE eliminada_en IS NULL;

-- "¿Dónde está el contrato 33926?"
CREATE INDEX onus_contrato_idx ON onus (contrato) WHERE eliminada_en IS NULL;

-- Reporte "ONU nuevas sin caja": filtra por fecha de autorización
CREATE INDEX onus_autorizada_idx ON onus (autorizada_en) WHERE eliminada_en IS NULL;

-- Down Migration

DROP TABLE onus;