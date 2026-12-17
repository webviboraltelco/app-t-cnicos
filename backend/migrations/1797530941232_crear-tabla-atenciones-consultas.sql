-- Up Migration
-- Cuándo se consultaron con ÉXITO las atenciones de cada contrato, aunque no tuviera ninguna.
-- Sin esto, "0 atenciones" y "nunca consultado" se ven igual (ninguna fila en atenciones).
CREATE TABLE atenciones_consultas (
  contrato              text        PRIMARY KEY,
  consultado_en         timestamptz NOT NULL DEFAULT now(),
  atenciones_recibidas  integer     NOT NULL,
  CONSTRAINT atenciones_consultas_recibidas_no_negativas CHECK (atenciones_recibidas >= 0)
);

-- Down Migration
DROP TABLE atenciones_consultas;