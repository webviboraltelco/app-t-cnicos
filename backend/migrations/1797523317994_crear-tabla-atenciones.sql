-- Up Migration
-- Atenciones de Scordsoft de los contratos de SmartOLT. Se acumulan noche tras noche:
-- la API solo trae las últimas 10, pero guardándolas cada día el historial crece.
-- Solo números de contrato, sin nombres. La observación es completa: solo la ven los ADMIN.
CREATE TABLE atenciones (
  id_atencion        bigint      PRIMARY KEY,     -- el mismo id de Scordsoft: si vuelve a llegar, se actualiza
  contrato           text        NOT NULL,
  tipo               text        NOT NULL,        -- texto original de Scordsoft
  es_revision        boolean     NOT NULL,        -- calculado en el código con esRevision()
  estado             text        NOT NULL,        -- REGISTRADA → ASIGNADA → EJECUTADA (o ANULADA)
  fecha_registro     date        NOT NULL,
  motivo             text,
  observacion        text,
  visto_primera_vez  timestamptz NOT NULL DEFAULT now(),
  visto_ultima_vez   timestamptz NOT NULL DEFAULT now()
);

-- Para la consulta del estudio: "revisiones del contrato X en los últimos 30 días"
CREATE INDEX atenciones_contrato_fecha ON atenciones (contrato, fecha_registro);

-- Down Migration
DROP TABLE atenciones;