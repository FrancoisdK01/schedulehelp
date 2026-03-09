-- ScheduleHelp - Field Sales Planner
-- Run this in Supabase SQL Editor to create the full schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enums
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

-- Profiles (extends Supabase auth.users)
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

-- Areas (e.g. Pretoria, Harties, West Rand)
CREATE TABLE areas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  region TEXT, -- Gauteng sub-region
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Area groups / day clusters (combine areas for a day)
CREATE TABLE area_groups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Area group members (which areas belong to which group)
CREATE TABLE area_group_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  area_group_id UUID REFERENCES area_groups(id) ON DELETE CASCADE,
  area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  sort_order INT DEFAULT 0,
  UNIQUE(area_group_id, area_id)
);

-- Adjacent areas (for route optimization)
CREATE TABLE area_adjacency (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  adjacent_area_id UUID REFERENCES areas(id) ON DELETE CASCADE,
  UNIQUE(area_id, adjacent_area_id),
  CHECK (area_id != adjacent_area_id)
);

-- Customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  location_name TEXT, -- From Excel "Name" or "Location Name"
  group_brand_chain TEXT,
  area_id UUID REFERENCES areas(id) ON DELETE SET NULL,
  suburb TEXT,
  region TEXT,
  address TEXT,
  address_navigation TEXT, -- Copyable for Maps/Waze
  lat NUMERIC,
  lng NUMERIC,
  customer_type customer_type DEFAULT 'on_trade',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  priority_tier INT DEFAULT 2 CHECK (priority_tier BETWEEN 1 AND 5), -- 1=highest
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

-- Customer contacts (optional Contact 1, Contact 2 with cell)
CREATE TABLE customer_contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT,
  role TEXT,
  cell_number TEXT,
  email TEXT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Schedule rules (recurring, configurable)
CREATE TABLE schedule_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  rule_type TEXT, -- e.g. 'friday_tasting', 'monthly_event'
  area_ids UUID[],
  day_of_week INT, -- 0=Sun, 5=Fri
  day_of_month INT,
  frequency TEXT, -- monthly, weekly
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Scoring weights (configurable from admin)
CREATE TABLE scoring_config (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT UNIQUE NOT NULL,
  value NUMERIC NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Daily plans
CREATE TABLE daily_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  plan_date DATE NOT NULL,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  area_group_id UUID REFERENCES area_groups(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(plan_date, rep_id)
);

-- Daily plan items (visits for the day)
CREATE TABLE daily_plan_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- Visits (actual visit records)
CREATE TABLE visits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- Visit outcomes (multiple per visit)
CREATE TABLE visit_outcomes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  outcome_tag outcome_tag NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Follow-ups
CREATE TABLE follow_ups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Custom daily tasks
CREATE TABLE custom_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- Success stories (mini wins)
CREATE TABLE success_stories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  story_date DATE NOT NULL,
  content TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Retail observations
CREATE TABLE retail_observations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  observation_date DATE NOT NULL,
  store_name TEXT,
  store_type TEXT, -- Checkers, PnP, etc.
  notes TEXT,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  order_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Listings
CREATE TABLE listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  listing_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trainings
CREATE TABLE trainings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  training_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Imports
CREATE TABLE imports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  filename TEXT,
  imported_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'pending', -- pending, processing, completed, failed
  total_rows INT,
  imported_rows INT,
  skipped_rows INT,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Import row mapping (column mapping for preview)
CREATE TABLE import_row_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  import_id UUID REFERENCES imports(id) ON DELETE CASCADE,
  source_column TEXT,
  target_field TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Attachments (photos, etc.)
CREATE TABLE attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
  retail_observation_id UUID REFERENCES retail_observations(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  filename TEXT,
  mime_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default scoring weights
INSERT INTO scoring_config (key, value, description) VALUES
  ('days_since_visit', 2, 'Weight for days since last visit'),
  ('active_status', 10, 'Bonus for active customers'),
  ('priority_tier', 3, 'Weight per priority tier (1=high)'),
  ('overdue_followup', 5, 'Boost for overdue follow-ups'),
  ('order_opportunity', 4, 'Boost for order opportunity'),
  ('listing_opportunity', 3, 'Boost for listing opportunity'),
  ('training_needed', 2, 'Boost if training needed'),
  ('new_prospect', 6, 'Boost for new/prospect customers');

-- Trigger for profiles on auth signup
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

-- RLS policies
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

-- Profiles: users can read/update own
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Managers can view all profiles" ON profiles FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

-- Areas: all authenticated can read, admins can write
CREATE POLICY "Authenticated can read areas" ON areas FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "Admin can manage areas" ON areas FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Area groups: same as areas
CREATE POLICY "Authenticated can read area_groups" ON area_groups FOR SELECT TO authenticated USING (deleted_at IS NULL);
CREATE POLICY "Admin can manage area_groups" ON area_groups FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Customers: reps see assigned, managers see all
CREATE POLICY "Reps see assigned customers" ON customers FOR SELECT TO authenticated USING (
  assigned_rep_id = auth.uid() OR assigned_rep_id IS NULL
);
CREATE POLICY "Managers see all customers" ON customers FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);
CREATE POLICY "Reps can manage assigned customers" ON customers FOR ALL TO authenticated USING (
  assigned_rep_id = auth.uid() OR assigned_rep_id IS NULL
);

-- Daily plans: reps own, managers can read
CREATE POLICY "Reps manage own daily plans" ON daily_plans FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Managers read daily plans" ON daily_plans FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

-- Daily plan items: via daily plan
CREATE POLICY "Reps manage own plan items" ON daily_plan_items FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM daily_plans WHERE id = daily_plan_id AND rep_id = auth.uid())
);

-- Visits: reps own, managers read
CREATE POLICY "Reps manage own visits" ON visits FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Managers read visits" ON visits FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('manager', 'admin'))
);

-- Custom tasks, success stories, retail obs: same pattern
CREATE POLICY "Reps manage own custom_tasks" ON custom_tasks FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own success_stories" ON success_stories FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own retail_observations" ON retail_observations FOR ALL TO authenticated USING (rep_id = auth.uid());
CREATE POLICY "Reps manage own follow_ups" ON follow_ups FOR ALL TO authenticated USING (rep_id = auth.uid());

-- Imports: authenticated
CREATE POLICY "Authenticated can manage imports" ON imports FOR ALL TO authenticated USING (true);
