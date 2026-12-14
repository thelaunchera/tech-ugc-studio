BEGIN;
CREATE TABLE IF NOT EXISTS ugc.creator_portfolio_settings(owner_id uuid PRIMARY KEY REFERENCES ugc.owners(id),settings jsonb NOT NULL CHECK(jsonb_typeof(settings)='object' AND octet_length(settings::text)<=32768),updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE ugc.creator_portfolio_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.creator_portfolio_settings FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.read_creator_settings(p_issuer text,p_subject text) RETURNS TABLE(settings jsonb) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT s.settings FROM ugc.creator_portfolio_settings s JOIN ugc.owners o ON o.id=s.owner_id WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject
$$;
CREATE OR REPLACE FUNCTION ugc.save_creator_settings(p_issuer text,p_subject text,p_settings jsonb) RETURNS TABLE(settings jsonb) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.creator_portfolio_settings AS s(owner_id,settings) SELECT o.id,p_settings FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject ON CONFLICT(owner_id) DO UPDATE SET settings=excluded.settings,updated_at=now() RETURNING s.settings
$$;
REVOKE ALL ON FUNCTION ugc.read_creator_settings(text,text),ugc.save_creator_settings(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.read_creator_settings(text,text),ugc.save_creator_settings(text,text,jsonb) TO ugc_worker;
COMMIT;
