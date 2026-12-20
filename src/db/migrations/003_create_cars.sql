-- Coches de cada usuario, y vínculo de cada repostaje con su coche.
CREATE TABLE IF NOT EXISTS cars (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(80) NOT NULL,
  year INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_cars_user_id') THEN
    ALTER TABLE cars ADD CONSTRAINT fk_cars_user_id
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cars_user_id ON cars (user_id);

ALTER TABLE refuels ADD COLUMN IF NOT EXISTS car_id INTEGER;

-- Al borrar un coche sus repostajes se conservan como "sin coche".
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_refuels_car_id') THEN
    ALTER TABLE refuels ADD CONSTRAINT fk_refuels_car_id
      FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE SET NULL;
  END IF;
END $$;
