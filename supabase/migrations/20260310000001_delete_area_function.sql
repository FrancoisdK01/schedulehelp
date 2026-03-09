-- Soft-delete area and unassign customers (runs with elevated privileges to bypass RLS)

CREATE OR REPLACE FUNCTION public.delete_area(p_area_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE customers SET area_id = NULL, updated_at = NOW() WHERE customers.area_id = p_area_id;
  UPDATE areas SET deleted_at = NOW(), updated_at = NOW() WHERE areas.id = p_area_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.delete_area(UUID) TO authenticated;
