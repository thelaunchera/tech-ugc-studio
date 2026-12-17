-- Dedicated Tech UGC Studio database only. Additive and idempotent; no owner records changed.
BEGIN;
CREATE TABLE IF NOT EXISTS ugc.studio_preferences (owner_id uuid PRIMARY KEY REFERENCES ugc.owners(id), preferences jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(preferences)='object' AND octet_length(preferences::text)<=8192), updated_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON ugc.studio_preferences FROM PUBLIC, ugc_workspace_api, ugc_worker;
CREATE OR REPLACE FUNCTION ugc.patch_studio_preferences(p_issuer text, p_subject text, p_seed jsonb, p_patch jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ DECLARE v_owner uuid; v_result jsonb; BEGIN IF p_seed IS NULL OR p_patch IS NULL OR jsonb_typeof(p_seed)<>'object' OR jsonb_typeof(p_patch)<>'object' OR octet_length(p_seed::text)>4096 OR octet_length(p_patch::text)>4096 OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_seed||p_patch) AS k WHERE k NOT IN ('ugc-nav-favorites','ugc-theme','ugc-start-module','ugc-display-name','ugc-motion-mode','ugc-workspace-density','ugc-button-style','ugc-dashboard-hero')) THEN RAISE EXCEPTION 'Invalid preferences' USING ERRCODE='22023'; END IF; SELECT o.id INTO v_owner FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject; IF NOT FOUND THEN RETURN NULL; END IF; INSERT INTO ugc.studio_preferences AS s(owner_id,preferences) VALUES(v_owner,p_seed||p_patch) ON CONFLICT(owner_id) DO UPDATE SET preferences=p_seed||s.preferences||p_patch,updated_at=now() RETURNING s.preferences INTO v_result; RETURN v_result; END $function$;

CREATE OR REPLACE FUNCTION ugc.read_studio_preferences(p_issuer text, p_subject text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$ SELECT coalesce((SELECT s.preferences FROM ugc.studio_preferences s JOIN ugc.owners o ON o.id=s.owner_id WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject),'{}'::jsonb) $function$;
REVOKE ALL ON FUNCTION ugc.read_studio_preferences(text,text),ugc.patch_studio_preferences(text,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.read_studio_preferences(text,text),ugc.patch_studio_preferences(text,text,jsonb,jsonb) TO ugc_workspace_api,ugc_workspace_executor,ugc_worker;
COMMIT;
