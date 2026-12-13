-- Borrar un usuario (desde el panel de Supabase o porque pide eliminar su cuenta) debe llevarse todos sus datos.
-- Antes, gasto y las tablas de presupuesto bloqueaban el borrado ("Database error deleting user").

ALTER TABLE public.gasto DROP CONSTRAINT IF EXISTS gasto_user_id_fkey;
ALTER TABLE public.gasto ADD CONSTRAINT gasto_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.presupuesto_mensual DROP CONSTRAINT IF EXISTS presupuesto_mensual_user_id_fkey;
ALTER TABLE public.presupuesto_mensual ADD CONSTRAINT presupuesto_mensual_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.presupuesto_categoria DROP CONSTRAINT IF EXISTS presupuesto_categoria_user_id_fkey;
ALTER TABLE public.presupuesto_categoria ADD CONSTRAINT presupuesto_categoria_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.movimiento_presupuesto DROP CONSTRAINT IF EXISTS movimiento_presupuesto_user_id_fkey;
ALTER TABLE public.movimiento_presupuesto ADD CONSTRAINT movimiento_presupuesto_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Estas tablas guardan user_id como texto: no admiten clave foránea hacia auth.users (uuid),
-- así que se limpian con un trigger. Los precios e instancias de un recurrente caen por cascada.
CREATE OR REPLACE FUNCTION public.delete_user_text_data() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  DELETE FROM public.gasto_recurrente_precio WHERE user_id = OLD.id::text;
  DELETE FROM public.gasto_recurrente WHERE user_id = OLD.id::text;
  DELETE FROM public.correo_consumo WHERE user_id = OLD.id::text;
  DELETE FROM public.correo_alias WHERE user_id = OLD.id::text;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.delete_user_text_data() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS delete_user_text_data ON auth.users;
CREATE TRIGGER delete_user_text_data AFTER DELETE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.delete_user_text_data();
