-- Apply after 20261001_mcp_oauth.sql and 20261013_mcp_account_security.sql.
-- OAuth 2.0 Dynamic Client Registration (RFC 7591) for public PKCE clients (Grok Bot, Cursor, ...).
-- Additive and idempotent: no change to existing grants, tokens or expense tables.
BEGIN;
CREATE TABLE IF NOT EXISTS public.mcp_dcr_clients (
  client_id text PRIMARY KEY CHECK (client_id ~ '^dcr_[A-Za-z0-9_-]{32}$'),
  client_name text NOT NULL CHECK (char_length(client_name) BETWEEN 1 AND 100),
  redirect_uris text[] NOT NULL CHECK (cardinality(redirect_uris) BETWEEN 1 AND 10),
  grant_types text[] NOT NULL CHECK (cardinality(grant_types) > 0 AND grant_types <@ ARRAY['authorization_code','refresh_token']::text[]),
  scopes text[] NOT NULL CHECK (cardinality(scopes) > 0 AND scopes <@ ARRAY['expenses:read','expenses:write']::text[]),
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mcp_dcr_clients_ip_created_idx ON public.mcp_dcr_clients(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS mcp_dcr_clients_created_idx ON public.mcp_dcr_clients(created_at);
ALTER TABLE public.mcp_dcr_clients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mcp_dcr_clients FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.mcp_dcr_clients TO service_role;

-- Registration with DB-backed rate limit (shared by all serverless workers):
-- 10 per hour per hashed IP and 300 per hour overall. Returns {"rate_limited":true} when exceeded.
CREATE OR REPLACE FUNCTION public.mcp_register_client(p_client_id text, p_client_name text, p_redirect_uris text[], p_grant_types text[], p_scopes text[], p_ip_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE issued timestamptz;
BEGIN
  -- Serialize so concurrent requests cannot overshoot the limits.
  PERFORM pg_advisory_xact_lock(hashtext('mcp_register_client'));
  -- Bounded cleanup of stale clients that never produced a grant.
  DELETE FROM public.mcp_dcr_clients WHERE client_id IN (
    SELECT c.client_id FROM public.mcp_dcr_clients c
    WHERE c.created_at < now() - interval '30 days'
      AND NOT EXISTS (SELECT 1 FROM public.mcp_oauth_grants g WHERE g.client_id = c.client_id)
    ORDER BY c.created_at LIMIT 100);
  IF (SELECT count(*) FROM public.mcp_dcr_clients WHERE ip_hash = p_ip_hash AND created_at > now() - interval '1 hour') >= 10
     OR (SELECT count(*) FROM public.mcp_dcr_clients WHERE created_at > now() - interval '1 hour') >= 300 THEN
    RETURN jsonb_build_object('rate_limited', true);
  END IF;
  INSERT INTO public.mcp_dcr_clients(client_id, client_name, redirect_uris, grant_types, scopes, ip_hash)
    VALUES (p_client_id, p_client_name, p_redirect_uris, p_grant_types, p_scopes, p_ip_hash)
    RETURNING created_at INTO issued;
  RETURN jsonb_build_object('client_id', p_client_id, 'client_id_issued_at', floor(extract(epoch FROM issued))::bigint);
END;
$$;

CREATE OR REPLACE FUNCTION public.mcp_get_dcr_client(p_client_id text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('client_id', client_id, 'client_name', client_name, 'redirect_uris', redirect_uris, 'scopes', scopes)
  FROM public.mcp_dcr_clients WHERE client_id = p_client_id;
$$;

-- Bearer verification for DCR clients: the caller does not know the client id of a token,
-- so look it up and reuse mcp_verify_access (expiry, revocation, ban check, rate limit).
CREATE OR REPLACE FUNCTION public.mcp_verify_dcr_access(p_token_hash text, p_resource text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE c public.mcp_dcr_clients; result jsonb;
BEGIN
  SELECT d.* INTO c FROM public.mcp_dcr_clients d
    JOIN public.mcp_oauth_grants g ON g.client_id = d.client_id
    JOIN public.mcp_oauth_tokens t ON t.grant_id = g.id
    WHERE t.token_hash = p_token_hash AND t.kind = 'access' LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  result := public.mcp_verify_access(p_token_hash, c.client_id, p_resource);
  IF result IS NULL OR result ? 'rate_limited' THEN RETURN result; END IF;
  RETURN result || jsonb_build_object('client_id', c.client_id, 'redirect_uris', c.redirect_uris);
END;
$$;

-- Active connections of one user (fixed clients + DCR clients) with the registered client name.
CREATE OR REPLACE FUNCTION public.mcp_user_connections(p_user_id uuid, p_client_ids text[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC), '[]'::jsonb) FROM (
    SELECT g.id, g.created_at, g.expires_at, g.scopes, g.client_id, d.client_name
    FROM public.mcp_oauth_grants g LEFT JOIN public.mcp_dcr_clients d ON d.client_id = g.client_id
    WHERE g.user_id = p_user_id AND g.revoked_at IS NULL AND g.expires_at > now()
      AND (g.client_id = ANY(p_client_ids) OR d.client_id IS NOT NULL)
    ORDER BY g.created_at DESC LIMIT 50
  ) x;
$$;

REVOKE ALL ON FUNCTION public.mcp_register_client(text,text,text[],text[],text[],text), public.mcp_get_dcr_client(text), public.mcp_verify_dcr_access(text,text), public.mcp_user_connections(uuid,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_register_client(text,text,text[],text[],text[],text), public.mcp_get_dcr_client(text), public.mcp_verify_dcr_access(text,text), public.mcp_user_connections(uuid,text[]) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
