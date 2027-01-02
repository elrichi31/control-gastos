BEGIN;

-- Supabase grants anon/authenticated full access to every new table and sequence in public.
-- The app only reaches data through the server's service role, so new ones start closed and a
-- migration that forgets its own REVOKE no longer exposes data through the public anon key.
-- Only affects objects created from now on by postgres (migrations and the SQL Editor);
-- existing tables, their data and service_role access do not change.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;

COMMIT;
