-- Un repostaje sin usuario debe fallar, no asignarse en silencio al usuario 1.
ALTER TABLE refuels ALTER COLUMN user_id DROP DEFAULT;

CREATE INDEX IF NOT EXISTS idx_refuels_car_id ON refuels(car_id);

-- Supabase publica las tablas de "public" en su API REST. Con RLS activado y sin
-- políticas nadie puede leerlas por ahí; esta app entra como propietaria y no se ve afectada.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE refuels ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
