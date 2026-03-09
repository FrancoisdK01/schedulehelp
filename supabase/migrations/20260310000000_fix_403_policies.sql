-- Fix 403: Allow reps to create areas, add customer_contacts RLS

-- Areas: allow any authenticated user to insert (reps need to create areas)
CREATE POLICY "Authenticated can create areas" ON areas
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Areas: allow authenticated to update (for editing)
CREATE POLICY "Authenticated can update areas" ON areas
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

-- customer_contacts: enable RLS and allow access when user can access the customer
ALTER TABLE customer_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow customer_contacts via customer access" ON customer_contacts
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = customer_contacts.customer_id
      AND (c.assigned_rep_id = auth.uid() OR c.assigned_rep_id IS NULL)
      AND c.deleted_at IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM customers c
      WHERE c.id = customer_contacts.customer_id
      AND (c.assigned_rep_id = auth.uid() OR c.assigned_rep_id IS NULL)
      AND c.deleted_at IS NULL
    )
  );
