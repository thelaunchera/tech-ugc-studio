BEGIN;
CREATE TABLE ugc.canva_oauth_pending (owner_id uuid PRIMARY KEY REFERENCES ugc.owners(id),state_hash text NOT NULL,browser_hash text NOT NULL,session_hash text NOT NULL,sealed_verifier text NOT NULL,expires_at timestamptz NOT NULL);
CREATE TABLE ugc.canva_connections (owner_id uuid PRIMARY KEY REFERENCES ugc.owners(id),sealed_tokens text NOT NULL,expires_at timestamptz NOT NULL,generation text NOT NULL,refreshing_until timestamptz);
ALTER TABLE ugc.canva_oauth_pending ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc.canva_oauth_pending FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.canva_oauth_pending FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE,DELETE ON ugc.canva_oauth_pending TO ugc_workspace_executor;
CREATE POLICY canva_oauth_pending_executor ON ugc.canva_oauth_pending FOR ALL TO ugc_workspace_executor USING(true) WITH CHECK(true);
ALTER TABLE ugc.canva_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc.canva_connections FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.canva_connections FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE,DELETE ON ugc.canva_connections TO ugc_workspace_executor;
CREATE POLICY canva_connections_executor ON ugc.canva_connections FOR ALL TO ugc_workspace_executor USING(true) WITH CHECK(true);
CREATE FUNCTION ugc.canva_begin(text,text,text,text,text,text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH saved AS (INSERT INTO ugc.canva_oauth_pending(owner_id,state_hash,browser_hash,session_hash,sealed_verifier,expires_at)
 SELECT o.id,$3,$4,$5,$6,now()+interval '10 minutes' FROM ugc.owners o JOIN ugc.sessions s ON s.owner_id=o.id
 WHERE o.auth_issuer=$1 AND o.auth_subject=$2 AND s.token_hash=$5 AND s.revoked_at IS NULL AND s.expires_at>now()
 ON CONFLICT(owner_id) DO UPDATE SET state_hash=excluded.state_hash,browser_hash=excluded.browser_hash,session_hash=excluded.session_hash,sealed_verifier=excluded.sealed_verifier,expires_at=excluded.expires_at RETURNING 1)
 SELECT EXISTS(SELECT FROM saved) $$;
CREATE FUNCTION ugc.canva_consume(text,text,text,text) RETURNS TABLE(sealed_verifier text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 DELETE FROM ugc.canva_oauth_pending p USING ugc.owners o,ugc.sessions s
 WHERE p.owner_id=o.id AND o.auth_issuer=$1 AND o.auth_subject=$2 AND p.state_hash=$3 AND p.browser_hash=$4
 AND p.expires_at>now() AND s.owner_id=o.id AND s.token_hash=p.session_hash AND s.revoked_at IS NULL AND s.expires_at>now()
 RETURNING p.sealed_verifier $$;
CREATE FUNCTION ugc.canva_read(text,text) RETURNS TABLE(sealed_tokens text,expires_at timestamptz,generation text,refreshing_until timestamptz) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT c.sealed_tokens,c.expires_at,c.generation,c.refreshing_until FROM ugc.canva_connections c JOIN ugc.owners o ON o.id=c.owner_id WHERE o.auth_issuer=$1 AND o.auth_subject=$2 $$;
CREATE FUNCTION ugc.canva_save(text,text,text,timestamptz,text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH saved AS (INSERT INTO ugc.canva_connections(owner_id,sealed_tokens,expires_at,generation)
 SELECT o.id,$3,$4,$5 FROM ugc.owners o WHERE o.auth_issuer=$1 AND o.auth_subject=$2
 ON CONFLICT(owner_id) DO UPDATE SET sealed_tokens=excluded.sealed_tokens,expires_at=excluded.expires_at,generation=excluded.generation,refreshing_until=NULL RETURNING 1)
 SELECT EXISTS(SELECT FROM saved) $$;
CREATE FUNCTION ugc.canva_claim(text,text,text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH claimed AS (UPDATE ugc.canva_connections c SET refreshing_until=now()+interval '45 seconds' FROM ugc.owners o
 WHERE c.owner_id=o.id AND o.auth_issuer=$1 AND o.auth_subject=$2 AND c.generation=$3 AND (c.refreshing_until IS NULL OR c.refreshing_until<now()) RETURNING 1)
 SELECT EXISTS(SELECT FROM claimed) $$;
CREATE FUNCTION ugc.canva_rotate(text,text,text,text,timestamptz,text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH saved AS (UPDATE ugc.canva_connections c SET sealed_tokens=$4,expires_at=$5,generation=$6,refreshing_until=NULL FROM ugc.owners o
 WHERE c.owner_id=o.id AND o.auth_issuer=$1 AND o.auth_subject=$2 AND c.generation=$3 AND c.refreshing_until>now() RETURNING 1)
 SELECT EXISTS(SELECT FROM saved) $$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.canva_begin(text,text,text,text,text,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_begin(text,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_begin(text,text,text,text,text,text) TO ugc_workspace_api;
ALTER FUNCTION ugc.canva_consume(text,text,text,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_consume(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_consume(text,text,text,text) TO ugc_workspace_api;
ALTER FUNCTION ugc.canva_read(text,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_read(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_read(text,text) TO ugc_workspace_api;
ALTER FUNCTION ugc.canva_save(text,text,text,timestamptz,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_save(text,text,text,timestamptz,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_save(text,text,text,timestamptz,text) TO ugc_workspace_api;
ALTER FUNCTION ugc.canva_claim(text,text,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_claim(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_claim(text,text,text) TO ugc_workspace_api;
ALTER FUNCTION ugc.canva_rotate(text,text,text,text,timestamptz,text) OWNER TO ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.canva_rotate(text,text,text,text,timestamptz,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.canva_rotate(text,text,text,text,timestamptz,text) TO ugc_workspace_api;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
COMMIT;
