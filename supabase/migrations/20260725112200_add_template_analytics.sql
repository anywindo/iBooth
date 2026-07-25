-- Add usage_count to templates
ALTER TABLE public.templates ADD COLUMN usage_count integer NOT NULL DEFAULT 0;

-- Create template_sessions table to track time-series usage
CREATE TABLE public.template_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.templates(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Index for fast queries
CREATE INDEX template_sessions_template_id_idx ON public.template_sessions(template_id);
CREATE INDEX template_sessions_created_at_idx ON public.template_sessions(created_at);

-- Enable RLS
ALTER TABLE public.template_sessions ENABLE ROW LEVEL SECURITY;

-- Anyone can insert a session
CREATE POLICY ts_insert ON public.template_sessions
  FOR INSERT TO public WITH CHECK (true);

-- Creators can read their own templates' sessions
CREATE POLICY ts_read ON public.template_sessions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.templates t 
      WHERE t.id = template_sessions.template_id 
      AND t.owner_id = auth.uid()
    )
  );

-- RPC to increment usage securely
CREATE OR REPLACE FUNCTION public.increment_template_usage(t_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Insert a session record
  INSERT INTO public.template_sessions (template_id) VALUES (t_id);
  
  -- Increment the denormalized counter
  UPDATE public.templates
  SET usage_count = usage_count + 1
  WHERE id = t_id;
END;
$$;

-- Grant execute to public
GRANT EXECUTE ON FUNCTION public.increment_template_usage(uuid) TO public;
