-- Phase 2 SEO: programmatic template slugs/categories & public creator profiles

ALTER TABLE public.templates
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS is_indexed boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS templates_slug_unique_idx
  ON public.templates (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS templates_category_idx
  ON public.templates (category);

CREATE OR REPLACE FUNCTION public.generate_template_slug()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  base_slug text;
  short_id text;
BEGIN
  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    base_slug := regexp_replace(lower(coalesce(NEW.name, 'template')), '[^a-z0-9]+', '-', 'g');
    base_slug := btrim(base_slug, '-');
    IF base_slug = '' THEN
      base_slug := 'template';
    END IF;
    short_id := substr(replace(NEW.id::text, '-', ''), 1, 6);
    NEW.slug := left(base_slug, 64) || '-' || short_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS templates_generate_slug ON public.templates;
CREATE TRIGGER templates_generate_slug
  BEFORE INSERT OR UPDATE ON public.templates
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_template_slug();

-- Backfill existing templates without slugs
UPDATE public.templates
SET slug = left(
  coalesce(nullif(btrim(regexp_replace(lower(coalesce(name, 'template')), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'template'),
  64
) || '-' || substr(replace(id::text, '-', ''), 1, 6)
WHERE slug IS NULL OR btrim(slug) = '';

-- Creator directory fields on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS website_url text,
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique_idx
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;
