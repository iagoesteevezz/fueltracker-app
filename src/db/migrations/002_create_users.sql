-- Usuarios, y vínculo de cada repostaje con su usuario.
-- Se puede ejecutar sobre una base que ya la tenía aplicada a mano.
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE refuels ADD COLUMN IF NOT EXISTS user_id INTEGER NOT NULL DEFAULT 1;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_refuels_user_id') THEN
    ALTER TABLE refuels ADD CONSTRAINT fk_refuels_user_id
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_refuels_user_id ON refuels(user_id);
