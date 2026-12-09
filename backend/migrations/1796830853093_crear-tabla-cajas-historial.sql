-- Up Migration

-- Historial de cambios de cada caja, detectados por el batch al comparar con SmartOLT.
-- Responde: "¿qué novedad tuvo esta caja?" (se movió, cambió de nombre, se instaló, desapareció...)
CREATE TABLE cajas_historial (
  id                bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  caja_smartolt_id  integer      NOT NULL REFERENCES cajas (smartolt_id),
  tipo              text         NOT NULL CHECK (tipo IN ('CREADA', 'MOVIDA', 'RENOMBRADA', 'INSTALADA', 'ELIMINADA', 'REAPARECIO')),
  antes             jsonb,
  despues           jsonb,
  detectado_en      timestamptz  NOT NULL DEFAULT now()
);

COMMENT ON TABLE  cajas_historial         IS 'Cambios de las cajas detectados por el batch (solo se inserta, nunca se edita)';
COMMENT ON COLUMN cajas_historial.antes   IS 'Datos antes del cambio (NULL si tipo = CREADA)';
COMMENT ON COLUMN cajas_historial.despues IS 'Datos después del cambio';

-- Para "dame el historial de ESTA caja, lo más reciente primero"
CREATE INDEX cajas_historial_caja_idx ON cajas_historial (caja_smartolt_id, detectado_en DESC);

-- Down Migration

DROP TABLE cajas_historial;