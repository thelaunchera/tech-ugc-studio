BEGIN;
CREATE TABLE ugc.sessions (
 token_hash text PRIMARY KEY CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 owner_id uuid NOT NULL REFERENCES ugc.owners(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days',
 revoked_at timestamptz
);
CREATE INDEX sessions_owner ON ugc.sessions(owner_id,expires_at);
ALTER TABLE ugc.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc.sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.sessions FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON ugc.sessions TO ugc_workspace_executor;
CREATE POLICY sessions_executor ON ugc.sessions FOR ALL TO ugc_workspace_executor USING(true) WITH CHECK(true);
CREATE FUNCTION ugc.create_session(p_issuer text,p_subject text,p_hash text)
RETURNS TABLE(expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.sessions AS s(token_hash,owner_id)
 SELECT p_hash,o.id FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject
 RETURNING s.expires_at
$$;
CREATE FUNCTION ugc.read_session(p_hash text)
RETURNS TABLE(auth_issuer text,auth_subject text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT o.auth_issuer,o.auth_subject FROM ugc.sessions s JOIN ugc.owners o ON o.id=s.owner_id
 WHERE s.token_hash=p_hash AND s.revoked_at IS NULL AND s.expires_at>now()
$$;
CREATE FUNCTION ugc.revoke_session(p_hash text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 UPDATE ugc.sessions SET revoked_at=now() WHERE token_hash=p_hash AND revoked_at IS NULL
$$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.create_session(text,text,text) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.read_session(text) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.revoke_session(text) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.create_session(text,text,text),ugc.read_session(text),ugc.revoke_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.create_session(text,text,text),ugc.read_session(text),ugc.revoke_session(text) TO ugc_workspace_api;
COMMIT;
