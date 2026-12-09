-- Up Migration

-- PostGIS: le enseña a Postgres a manejar coordenadas (el contenedor ya lo trae activo)
CREATE EXTENSION IF NOT EXISTS postgis;

-- Cajas (NAP / splitters) tal como vienen de SmartOLT.
-- La llave es el id de SmartOLT, NUNCA el nombre (los nombres cambian).
CREATE TABLE cajas (
  smartolt_id      integer      PRIMARY KEY,
  nombre           text         NOT NULL,
  numero_puertos   smallint     CHECK (numero_puertos > 0),
  primer_puerto    smallint     NOT NULL DEFAULT 1 CHECK (primer_puerto IN (0, 1)),
  zona             text,
  ubicacion        geography(Point, 4326),
  nota             text,
  estado           text         NOT NULL CHECK (estado IN ('PLANEADA', 'INSTALADA')),
  eliminada_en     timestamptz,
  sincronizado_en  timestamptz  NOT NULL,
  creado_en        timestamptz  NOT NULL DEFAULT now(),
  actualizado_en   timestamptz  NOT NULL DEFAULT now()
);

COMMENT ON TABLE  cajas                 IS 'Copia de solo lectura de las cajas (odbs) de SmartOLT';
COMMENT ON COLUMN cajas.ubicacion       IS 'Punto GPS (lon, lat). NULL = sin coordenadas o inválidas → va a "Por corregir"';
COMMENT ON COLUMN cajas.estado          IS 'Calculado por el batch: la nota empieza con PLANEADA → PLANEADA, si no → INSTALADA';
COMMENT ON COLUMN cajas.eliminada_en    IS 'Borrado lógico: fecha en que la caja dejó de aparecer en SmartOLT';

-- Índice espacial: "cajas a menos de X metros de este punto"
CREATE INDEX cajas_ubicacion_idx ON cajas USING gist (ubicacion);

-- Índice para filtrar por sector (ej: La Campiña), solo cajas vigentes
CREATE INDEX cajas_zona_idx ON cajas (zona) WHERE eliminada_en IS NULL;

-- Down Migration

DROP TABLE cajas;