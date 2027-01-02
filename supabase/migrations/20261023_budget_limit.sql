-- Presupuesto con un solo monto: el límite que la persona fija para el mes, sin repartirlo por
-- categorías. NULL = como siempre, el presupuesto es la suma de lo planeado por categoría.
-- `total` sigue siendo el presupuesto vigente (limite si existe, si no la suma), así que el resumen,
-- la app móvil y los asistentes lo leen sin cambios.
-- Idempotente. El código ya desplegado funciona antes y después de aplicarla; aplícala antes de publicar.
BEGIN;

ALTER TABLE public.presupuesto_mensual ADD COLUMN IF NOT EXISTS limite numeric(10,2);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'presupuesto_mensual_limite_positivo' AND conrelid = 'public.presupuesto_mensual'::regclass) THEN
    ALTER TABLE public.presupuesto_mensual ADD CONSTRAINT presupuesto_mensual_limite_positivo
      CHECK (limite IS NULL OR limite > 0);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
