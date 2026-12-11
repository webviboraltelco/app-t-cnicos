-- Up Migration

-- Personas que entran a la plataforma. NUNCA se guarda la contraseña: solo su huella (scrypt).
CREATE TABLE usuarios (
  id                 integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario            text         NOT NULL,
  nombre             text         NOT NULL,
  rol                text         NOT NULL,
  contrasena_hash    text         NOT NULL,
  activo             boolean      NOT NULL DEFAULT true,
  ultimo_ingreso_en  timestamptz,
  creado_en          timestamptz  NOT NULL DEFAULT now(),
  actualizado_en     timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT usuarios_rol_valido     CHECK (rol IN ('TECNICO', 'ADMIN')),
  CONSTRAINT usuarios_formato_valido CHECK (usuario ~ '^[a-z0-9._-]{3,30}$'),
  CONSTRAINT usuarios_hash_scrypt    CHECK (contrasena_hash LIKE 'scrypt$%')
);

-- "Sebastian" y "sebastian" no pueden ser dos usuarios distintos
CREATE UNIQUE INDEX usuarios_usuario_unico ON usuarios (lower(usuario));

COMMENT ON COLUMN usuarios.contrasena_hash IS 'Huella scrypt de la contraseña. La contraseña real nunca se guarda';
COMMENT ON COLUMN usuarios.activo          IS 'false = no puede entrar (se desactiva en vez de borrar, para no perder el rastro)';

-- Down Migration

DROP TABLE usuarios;