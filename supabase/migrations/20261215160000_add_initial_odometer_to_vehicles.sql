-- Add initial_odometer column to vehicles table
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS initial_odometer numeric NOT NULL DEFAULT 0 CHECK (initial_odometer >= 0);
