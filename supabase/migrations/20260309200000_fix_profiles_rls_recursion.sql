-- Fix infinite recursion in profiles RLS
-- Policies that check profiles from within profiles cause recursion.
-- Use SECURITY DEFINER functions to bypass RLS when checking role.

CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('manager', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Drop and recreate profiles policies
DROP POLICY IF EXISTS "Managers can view all profiles" ON profiles;

CREATE POLICY "Managers can view all profiles" ON profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR is_manager());

-- Drop and recreate policies that reference profiles (use is_manager/is_admin)
DROP POLICY IF EXISTS "Admin can manage areas" ON areas;
CREATE POLICY "Admin can manage areas" ON areas
  FOR ALL TO authenticated
  USING (is_admin());

DROP POLICY IF EXISTS "Admin can manage area_groups" ON area_groups;
CREATE POLICY "Admin can manage area_groups" ON area_groups
  FOR ALL TO authenticated
  USING (is_admin());

DROP POLICY IF EXISTS "Managers see all customers" ON customers;
CREATE POLICY "Managers see all customers" ON customers
  FOR SELECT TO authenticated
  USING (assigned_rep_id = auth.uid() OR assigned_rep_id IS NULL OR is_manager());

DROP POLICY IF EXISTS "Managers read daily plans" ON daily_plans;
CREATE POLICY "Managers read daily plans" ON daily_plans
  FOR SELECT TO authenticated
  USING (rep_id = auth.uid() OR is_manager());

DROP POLICY IF EXISTS "Managers read visits" ON visits;
CREATE POLICY "Managers read visits" ON visits
  FOR SELECT TO authenticated
  USING (rep_id = auth.uid() OR is_manager());
