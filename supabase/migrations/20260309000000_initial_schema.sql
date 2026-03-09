-- ScheduleHelp - Field Sales Planner
-- Initial schema migration

CREATE TYPE user_role AS ENUM ('rep', 'manager', 'admin');
CREATE TYPE customer_type AS ENUM ('on_trade', 'off_con', 'retail', 'prospect');
CREATE TYPE customer_source AS ENUM ('excel_import', 'old_rnv', 'current_rnv', 'ngf_top', 'meridian', 'manual');
CREATE TYPE visit_status AS ENUM ('planned', 'visited', 'cancelled', 'no_one_available', 'rescheduled', 'completed');
CREATE TYPE outcome_tag AS ENUM (
  'order_placed', 'listing_secured', 'meeting_booked', 'tasting_booked', 'training_done',
  'no_response', 'stock_issue', 'pricing_issue', 'missing_wines', 'relationship_building',
  'cold_call'
);
CREATE TYPE task_type AS ENUM ('follow_up_email', 'call_customer', 'check_stock', 'door_tasting', 'training', 'admin', 'order_submission', 'other');

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  role user_role DEFAULT 'rep',
  avatar_url TEXT,
  daily_visit_target INT DEFAULT 8,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  region TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE area_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE area_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_group_id UUID REFERENCES area_groups(id) ON DELETE CASCADE,
  area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  sort_order INT DEFAULT 0,
  UNIQUE(area_group_id, area_id)
);

CREATE TABLE area_adjacency (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  adjacent_area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  UNIQUE(area_id, adjacent_area_id),
  CHECK (area_id != adjacent_area_id)
);

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location_name TEXT,
  group_brand_chain TEXT,
  area_id UUID REFERENCES areas(id) ON DELETE SET NULL,
  suburb TEXT,
  region TEXT,
  address TEXT,
  address_navigation TEXT,
  lat NUMERIC,
  lng NUMERIC,
  customer_type customer_type DEFAULT 'on_trade',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  priority_tier INT DEFAULT 2 CHECK (priority_tier BETWEEN 1 AND 5),
  source customer_source DEFAULT 'manual',
  last_visit_date DATE,
  next_follow_up_date DATE,
  notes TEXT,
  tags TEXT[],
  assigned_rep_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE customer_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT,
  role TEXT,
  cell_number TEXT,
  email TEXT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE schedule_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rule_type TEXT,
  area_ids UUID[],
  day_of_week INT,
  day_of_month INT,
  frequency TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE scoring_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value NUMERIC NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE daily_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_date DATE NOT NULL,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  area_group_id UUID REFERENCES area_groups(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(plan_date, rep_id)
);

CREATE TABLE daily_plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_plan_id UUID REFERENCES daily_plans(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  planned_arrival_time TIME,
  planned_duration_mins INT DEFAULT 30,
  visit_purpose TEXT,
  is_backup BOOLEAN DEFAULT FALSE,
  is_pinned BOOLEAN DEFAULT FALSE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_plan_item_id UUID REFERENCES daily_plan_items(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  status visit_status DEFAULT 'planned',
  planned_notes TEXT,
  follow_up_notes TEXT,
  next_follow_up_date DATE,
  is_productive BOOLEAN,
  copy_manager_on_followup BOOLEAN DEFAULT FALSE,
  actual_check_in TIMESTAMPTZ,
  actual_check_out TIMESTAMPTZ,
  actual_duration_mins INT,
  is_ad_hoc BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE visit_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  outcome_tag outcome_tag NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE custom_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  task_date DATE NOT NULL,
  title TEXT NOT NULL,
  task_type task_type DEFAULT 'other',
  planned_time TIME,
  estimated_duration_mins INT,
  notes TEXT,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE success_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  story_date DATE NOT NULL,
  content TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE retail_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  observation_date DATE NOT NULL,
  store_name TEXT,
  store_type TEXT,
  notes TEXT,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  order_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  listing_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE trainings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  training_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename TEXT,
  imported_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'pending',
  total_rows INT,
  imported_rows INT,
  skipped_rows INT,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE import_row_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id UUID REFERENCES imports(id) ON DELETE CASCADE,
  source_column TEXT,
  target_field TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  retail_observation_id UUID REFERENCES retail_observations(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  filename TEXT,
  mime_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO scoring_config (key, value, description) VALUES
  ('days_since_visit', 2, 'Weight for days since last visit'),
  ('active_status', 10, 'Bonus for active customers'),
  ('priority_tier', 3, 'Weight per priority tier (1=high)'),
  ('overdue_followup', 5, 'Boost for overdue follow-ups'),
  ('order_opportunity', 4, 'Boost for order opportunity'),
  ('listing_opportunity', 3, 'Boost for listing opportunity'),
  ('training_needed', 2, 'Boost if training needed'),
  ('new_prospect', 6, 'Boost for new/prospect customers');

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE area_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_plan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE success_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE retail_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE imports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Managers can view all profiles" ON profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

CREATE POLICY "Authenticated can read areas" ON areas FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "Admin can manage areas" ON areas FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Authenticated can read area_groups" ON area_groups FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "Admin can manage area_groups" ON area_groups FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Reps see assigned customers" ON customers FOR SELECT TO authenticated USING (
  assigned_rep_id = auth.uid() OR assigned_rep_id IS NULL
);
CREATE POLICY "Managers see all customers" ON customers FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);
CREATE POLICY "Reps can manage assigned customers" ON customers FOR ALL TO authenticated USING (
  assigned_rep_id = auth.uid() OR assigned_rep_id IS NULL
);

CREATE POLICY "Reps manage own daily plans" ON daily_plans FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Managers read daily plans" ON daily_plans FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

CREATE POLICY "Reps manage own plan items" ON daily_plan_items FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM daily_plans WHERE id = daily_plan_id AND rep_id = auth.uid())
);

CREATE POLICY "Reps manage own visits" ON visits FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Managers read visits" ON visits FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

CREATE POLICY "Reps manage own custom_tasks" ON custom_tasks FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own success_stories" ON success_stories FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own retail_observations" ON retail_observations FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own follow_ups" ON follow_ups FOR ALL TO authenticated USING (rep_id = auth.uid());

CREATE POLICY "Authenticated can manage imports" ON imports FOR ALL TO authenticated USING (true);
