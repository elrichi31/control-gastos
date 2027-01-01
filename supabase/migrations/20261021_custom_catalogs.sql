-- Categorías y métodos de pago propios de cada usuario.
--   user_id NULL: catálogo compartido de siempre (no se toca ni se puede editar desde la app).
--   user_id con valor: solo lo ve y lo usa esa persona.
-- No cambia ningún gasto existente. Aplicar ANTES de desplegar el código; el código anterior sigue
-- funcionando con ella. Aplicable más de una vez.
BEGIN;

ALTER TABLE public.categoria ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.metodo_pago ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- El nombre era único para toda la app: dos personas no podrían tener "Mascotas". Ahora lo es por dueño.
ALTER TABLE public.categoria DROP CONSTRAINT IF EXISTS categoria_nombre_key;
ALTER TABLE public.metodo_pago DROP CONSTRAINT IF EXISTS metodo_pago_nombre_key;
CREATE UNIQUE INDEX IF NOT EXISTS categoria_nombre_compartida ON public.categoria(lower(nombre)) WHERE user_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS categoria_nombre_propia ON public.categoria(user_id, lower(nombre)) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS metodo_pago_nombre_compartido ON public.metodo_pago(lower(nombre)) WHERE user_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS metodo_pago_nombre_propio ON public.metodo_pago(user_id, lower(nombre)) WHERE user_id IS NOT NULL;

-- Hay filas creadas con el id a mano (categoria va por 9 y su secuencia por 7): sin esto el primer alta choca.
SELECT setval(pg_get_serial_sequence('public.categoria', 'id'), greatest((SELECT max(id) FROM public.categoria), (SELECT last_value FROM public.categoria_id_seq)));
SELECT setval(pg_get_serial_sequence('public.metodo_pago', 'id'), greatest((SELECT max(id) FROM public.metodo_pago), (SELECT last_value FROM public.metodo_pago_id_seq)));

-- Nadie puede usar la categoría o el método de otra persona, venga la escritura de la web, el correo o el MCP.
CREATE OR REPLACE FUNCTION public.check_catalog_owner() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE fila jsonb := to_jsonb(NEW);
BEGIN
  IF EXISTS (SELECT 1 FROM public.categoria c WHERE c.id = (fila->>'categoria_id')::bigint
      AND c.user_id IS NOT NULL AND c.user_id::text IS DISTINCT FROM fila->>'user_id')
    OR EXISTS (SELECT 1 FROM public.metodo_pago m WHERE m.id = (fila->>'metodo_pago_id')::bigint
      AND m.user_id IS NOT NULL AND m.user_id::text IS DISTINCT FROM fila->>'user_id') THEN
    RAISE EXCEPTION 'Categoría o método de pago no disponible' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.check_catalog_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS check_catalog_owner ON public.gasto;
CREATE TRIGGER check_catalog_owner BEFORE INSERT OR UPDATE OF categoria_id, metodo_pago_id, user_id ON public.gasto
  FOR EACH ROW EXECUTE FUNCTION public.check_catalog_owner();
DROP TRIGGER IF EXISTS check_catalog_owner ON public.gasto_recurrente;
CREATE TRIGGER check_catalog_owner BEFORE INSERT OR UPDATE OF categoria_id, metodo_pago_id, user_id ON public.gasto_recurrente
  FOR EACH ROW EXECUTE FUNCTION public.check_catalog_owner();
DROP TRIGGER IF EXISTS check_catalog_owner ON public.presupuesto_categoria;
CREATE TRIGGER check_catalog_owner BEFORE INSERT OR UPDATE OF categoria_id, user_id ON public.presupuesto_categoria
  FOR EACH ROW EXECUTE FUNCTION public.check_catalog_owner();
DROP TRIGGER IF EXISTS check_catalog_owner ON public.movimiento_presupuesto;
CREATE TRIGGER check_catalog_owner BEFORE INSERT OR UPDATE OF metodo_pago_id, user_id ON public.movimiento_presupuesto
  FOR EACH ROW EXECUTE FUNCTION public.check_catalog_owner();

-- Elimina una categoría o método propio. Si está en uso no borra nada salvo que se diga a cuál pasar
-- sus datos: los recurrentes caen en cascada con su categoría y no deben perderse sin avisar.
CREATE OR REPLACE FUNCTION public.delete_catalog_item(p_user_id uuid, p_kind text, p_id integer, p_move_to integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE gastos integer; recurrentes integer; presupuestos integer; pc record; destino bigint;
BEGIN
  IF p_kind = 'categoria' THEN
    PERFORM 1 FROM public.categoria WHERE id = p_id AND user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('estado', 'no_encontrado'); END IF;
    SELECT count(*) INTO gastos FROM public.gasto WHERE categoria_id = p_id;
    SELECT count(*) INTO recurrentes FROM public.gasto_recurrente WHERE categoria_id = p_id;
    SELECT count(*) INTO presupuestos FROM public.presupuesto_categoria WHERE categoria_id = p_id;
  ELSIF p_kind = 'metodo_pago' THEN
    PERFORM 1 FROM public.metodo_pago WHERE id = p_id AND user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('estado', 'no_encontrado'); END IF;
    SELECT count(*) INTO gastos FROM public.gasto WHERE metodo_pago_id = p_id;
    SELECT count(*) INTO recurrentes FROM public.gasto_recurrente WHERE metodo_pago_id = p_id;
    SELECT count(*) INTO presupuestos FROM public.movimiento_presupuesto WHERE metodo_pago_id = p_id;
  ELSE
    RAISE EXCEPTION 'Catálogo inválido' USING ERRCODE = '22023';
  END IF;

  IF gastos + recurrentes + presupuestos > 0 AND p_move_to IS NULL THEN
    RETURN jsonb_build_object('estado', 'en_uso', 'gastos', gastos, 'recurrentes', recurrentes, 'presupuestos', presupuestos);
  END IF;

  IF p_kind = 'categoria' THEN
    IF p_move_to IS NOT NULL THEN
      PERFORM 1 FROM public.categoria WHERE id = p_move_to AND id <> p_id AND (user_id IS NULL OR user_id = p_user_id) FOR KEY SHARE;
      IF NOT FOUND THEN RETURN jsonb_build_object('estado', 'destino_invalido'); END IF;
      UPDATE public.gasto SET categoria_id = p_move_to WHERE categoria_id = p_id;
      UPDATE public.gasto_recurrente SET categoria_id = p_move_to WHERE categoria_id = p_id;
      -- Si el mes ya presupuesta la categoría de destino, se juntan en vez de quedar repetida.
      FOR pc IN SELECT * FROM public.presupuesto_categoria WHERE categoria_id = p_id ORDER BY id LOOP
        SELECT min(id) INTO destino FROM public.presupuesto_categoria
          WHERE presupuesto_mensual_id = pc.presupuesto_mensual_id AND categoria_id = p_move_to;
        IF destino IS NULL THEN
          UPDATE public.presupuesto_categoria SET categoria_id = p_move_to WHERE id = pc.id;
        ELSE
          UPDATE public.movimiento_presupuesto SET presupuesto_categoria_id = destino WHERE presupuesto_categoria_id = pc.id;
          UPDATE public.presupuesto_categoria SET total_categoria = coalesce(total_categoria, 0) + coalesce(pc.total_categoria, 0),
            cantidad_gastos = coalesce(cantidad_gastos, 0) + coalesce(pc.cantidad_gastos, 0) WHERE id = destino;
          DELETE FROM public.presupuesto_categoria WHERE id = pc.id;
        END IF;
      END LOOP;
    END IF;
    UPDATE public.correo_consumo SET categoria_id = p_move_to WHERE categoria_id = p_id AND user_id = p_user_id::text;
    DELETE FROM public.categoria WHERE id = p_id;
  ELSE
    IF p_move_to IS NOT NULL THEN
      PERFORM 1 FROM public.metodo_pago WHERE id = p_move_to AND id <> p_id AND (user_id IS NULL OR user_id = p_user_id) FOR KEY SHARE;
      IF NOT FOUND THEN RETURN jsonb_build_object('estado', 'destino_invalido'); END IF;
      UPDATE public.gasto SET metodo_pago_id = p_move_to WHERE metodo_pago_id = p_id;
      UPDATE public.gasto_recurrente SET metodo_pago_id = p_move_to WHERE metodo_pago_id = p_id;
      UPDATE public.movimiento_presupuesto SET metodo_pago_id = p_move_to WHERE metodo_pago_id = p_id;
    END IF;
    UPDATE public.correo_consumo SET metodo_pago_id = p_move_to WHERE metodo_pago_id = p_id AND user_id = p_user_id::text;
    DELETE FROM public.metodo_pago WHERE id = p_id;
  END IF;
  RETURN jsonb_build_object('estado', 'eliminado', 'gastos', gastos, 'recurrentes', recurrentes, 'presupuestos', presupuestos);
END $$;
REVOKE ALL ON FUNCTION public.delete_catalog_item(uuid, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_catalog_item(uuid, text, integer, integer) TO service_role;
GRANT USAGE ON SEQUENCE public.categoria_id_seq, public.metodo_pago_id_seq TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
