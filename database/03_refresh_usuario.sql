-- Laboratorio 05. Migración incremental: sin tablas nuevas y sin eliminar datos.
-- Ejecutar una sola vez por entorno; IF NOT EXISTS permite repetirla.
ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS refresh_token_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS refresh_token_expira_en TIMESTAMPTZ;

COMMENT ON COLUMN usuario.refresh_token_hash IS
  'SHA-256 del secreto de refresh activo. NULL si no existe sesion renovable.';
COMMENT ON COLUMN usuario.refresh_token_expira_en IS
  'Caducidad de la unica sesion renovable del usuario.';
