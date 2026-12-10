-- Up Migration

-- Último estado CONOCIDO de cada contrato en Wispro y Scordsoft.
-- Regla (opción B): si una consulta falla, NO se borra el último dato bueno;
-- solo se anota el intento fallido. El puerto se clasifica con el último dato y su antigüedad.
CREATE TABLE contratos_estado (
  contrato                 text         PRIMARY KEY,

  wispro_estado            text         CHECK (wispro_estado IN ('HABILITADO', 'DESHABILITADO', 'NO_EXISTE', 'INCONSISTENTE')),
  wispro_verificado_en     timestamptz,

  scordsoft_estados        text[],
  scordsoft_verificado_en  timestamptz,

  ultimo_intento_en        timestamptz  NOT NULL,
  ultimo_error             text,

  creado_en                timestamptz  NOT NULL DEFAULT now(),
  actualizado_en           timestamptz  NOT NULL DEFAULT now(),

  -- Si hay estado, debe saberse cuándo se obtuvo (y al revés)
  CHECK ((wispro_estado IS NULL) = (wispro_verificado_en IS NULL)),
  CHECK ((scordsoft_estados IS NULL) = (scordsoft_verificado_en IS NULL))
);

COMMENT ON TABLE  contratos_estado                   IS 'Último estado conocido de cada contrato en Wispro y Scordsoft (solo los que tienen ONU en una caja)';
COMMENT ON COLUMN contratos_estado.wispro_estado     IS 'NULL = Wispro nunca ha respondido para este contrato';
COMMENT ON COLUMN contratos_estado.scordsoft_estados IS 'Estados del servicio de internet (lista: puede haber 0, 1 o más). NULL = nunca ha respondido';
COMMENT ON COLUMN contratos_estado.ultimo_error      IS 'NULL = el último intento salió bien en ambos sistemas';

-- Down Migration

DROP TABLE contratos_estado;