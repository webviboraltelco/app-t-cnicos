-- Up Migration
-- Historial diario de potencia por CONTRATO (no por ONU: si cambian el equipo, el historial sigue).
-- Una fila por contrato y día (hora Colombia). Cada sincronización SUMA sus lecturas a la fila del día.
CREATE TABLE potencias_diarias (
  contrato        text          NOT NULL,
  fecha           date          NOT NULL,
  minima_dbm      numeric(6, 2),          -- solo lecturas Online con potencia
  maxima_dbm      numeric(6, 2),
  suma_dbm        numeric(12, 2) NOT NULL DEFAULT 0, -- promedio = suma_dbm / con_potencia
  con_potencia    integer       NOT NULL DEFAULT 0,
  buenas          integer       NOT NULL DEFAULT 0,
  regulares       integer       NOT NULL DEFAULT 0,
  malas           integer       NOT NULL DEFAULT 0,
  los             integer       NOT NULL DEFAULT 0,
  sin_energia     integer       NOT NULL DEFAULT 0,
  offline         integer       NOT NULL DEFAULT 0,
  sin_dato        integer       NOT NULL DEFAULT 0,
  actualizado_en  timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (contrato, fecha),
  CONSTRAINT potencias_contadores_no_negativos CHECK (
    con_potencia >= 0 AND buenas >= 0 AND regulares >= 0 AND malas >= 0
    AND los >= 0 AND sin_energia >= 0 AND offline >= 0 AND sin_dato >= 0
  ),
  CONSTRAINT potencias_minima_menor_o_igual_maxima CHECK (
    minima_dbm IS NULL OR maxima_dbm IS NULL OR minima_dbm <= maxima_dbm
  )
);

-- Para reportes por día y para borrar el historial viejo (más de 400 días) más adelante
CREATE INDEX potencias_diarias_fecha ON potencias_diarias (fecha);

-- Down Migration
DROP TABLE potencias_diarias;