-- Up Migration
-- Contraseña temporal con cambio obligatorio y cierre de sesiones al cambiar la contraseña.
ALTER TABLE usuarios
  ADD COLUMN debe_cambiar_clave       boolean     NOT NULL DEFAULT false,
  ADD COLUMN clave_temporal_vence_en  timestamptz,
  ADD COLUMN sesiones_validas_desde   timestamptz NOT NULL DEFAULT now();

-- Si tiene temporal pendiente, debe tener fecha de vencimiento
ALTER TABLE usuarios ADD CONSTRAINT usuarios_temporal_con_vencimiento
  CHECK (NOT debe_cambiar_clave OR clave_temporal_vence_en IS NOT NULL);

COMMENT ON COLUMN usuarios.debe_cambiar_clave      IS 'true = tiene contraseña temporal: solo puede cambiarla';
COMMENT ON COLUMN usuarios.sesiones_validas_desde  IS 'Toda sesión creada antes de esta fecha se rechaza (cambio o restablecimiento de contraseña)';

-- Down Migration
ALTER TABLE usuarios DROP CONSTRAINT usuarios_temporal_con_vencimiento;
ALTER TABLE usuarios
  DROP COLUMN sesiones_validas_desde,
  DROP COLUMN clave_temporal_vence_en,
  DROP COLUMN debe_cambiar_clave;