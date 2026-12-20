-- token_version: al subirla dejan de valer todas las sesiones abiertas con la anterior.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_budget NUMERIC(8,2);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_monthly_budget_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_monthly_budget_check CHECK (monthly_budget > 0);
  END IF;
END $$;
