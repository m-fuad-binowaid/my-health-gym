-- ============================================================================
-- My Health Gym - Supabase Database Schema
-- Table: items
-- Run this script in the Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Create table `items`
CREATE TABLE IF NOT EXISTS public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  image TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'shifa',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

-- 3. Policy: Allow Public Read for Active Items
DROP POLICY IF EXISTS "Allow public read active items" ON public.items;
CREATE POLICY "Allow public read active items"
  ON public.items
  FOR SELECT
  TO public
  USING (active = true);

-- 4. Policy: Allow Authenticated Users Full CRUD Access (Admin)
DROP POLICY IF EXISTS "Allow authenticated full access" ON public.items;
CREATE POLICY "Allow authenticated full access"
  ON public.items
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_items_category ON public.items(category);
CREATE INDEX IF NOT EXISTS idx_items_active ON public.items(active);
CREATE INDEX IF NOT EXISTS idx_items_created_at ON public.items(created_at DESC);

-- 6. Trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_items_updated ON public.items;
CREATE TRIGGER on_items_updated
  BEFORE UPDATE ON public.items
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 7. Seed Initial Data (Matching My Health Gym unified packages)
INSERT INTO public.items (title, price, image, category, active)
SELECT * FROM (VALUES
  ('3 شهور', 850.00, '', 'shifa', true),
  ('6 شهور', 1200.00, '', 'shifa', true),
  ('سنة', 2000.00, '', 'shifa', true),
  ('3 شهور', 850.00, '', 'mansouraSaadah', true),
  ('6 شهور', 1200.00, '', 'mansouraSaadah', true),
  ('سنة', 2000.00, '', 'mansouraSaadah', true)
) AS v(title, price, image, category, active)
WHERE NOT EXISTS (SELECT 1 FROM public.items LIMIT 1);

-- 8. Site-wide Settings Table (`site_settings`) for Live Admin Sync
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY,
  config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read site_settings" ON public.site_settings;
CREATE POLICY "Allow public read site_settings"
  ON public.site_settings
  FOR SELECT
  TO public
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated write site_settings" ON public.site_settings;
CREATE POLICY "Allow authenticated write site_settings"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP TRIGGER IF EXISTS on_site_settings_updated ON public.site_settings;
CREATE TRIGGER on_site_settings_updated
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
