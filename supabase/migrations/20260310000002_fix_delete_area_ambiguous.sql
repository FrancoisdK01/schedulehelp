-- Fix ambiguous column reference in delete_area function (qualify table columns)

CREATE OR REPLACE FUNCTION public.delete_area(area_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE customers SET area_id = NULL, updated_at = NOW() WHERE customers.area_id = delete_area.area_id;
  UPDATE areas SET deleted_at = NOW(), updated_at = NOW() WHERE areas.id = delete_area.area_id;
END;
$$;
