BEGIN;
ALTER TABLE ugc.owners ADD COLUMN login_digest text UNIQUE, ADD COLUMN code_sent timestamptz, ADD COLUMN code_attempts integer NOT NULL DEFAULT 0;
GRANT UPDATE(code_sent,code_attempts) ON ugc.owners TO ugc_workspace_executor;
CREATE POLICY otp_limits ON ugc.owners FOR UPDATE TO ugc_workspace_executor USING (login_digest IS NOT NULL) WITH CHECK (login_digest IS NOT NULL);
CREATE FUNCTION ugc.reserve_login(p_digest text,p_send boolean)
RETURNS TABLE(issuer text, subject text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 UPDATE ugc.owners o SET
 code_sent=CASE WHEN p_send THEN now() ELSE o.code_sent END,
 code_attempts=CASE WHEN p_send THEN 0 ELSE o.code_attempts+1 END
 WHERE o.login_digest=p_digest AND
 ((p_send AND (o.code_sent IS NULL OR o.code_sent<now()-interval '60 seconds'))
 OR (NOT p_send AND o.code_sent>now()-interval '10 minutes' AND o.code_attempts<5))
 RETURNING o.auth_issuer,o.auth_subject
$$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.reserve_login(text,boolean) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.reserve_login(text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.reserve_login(text,boolean) TO ugc_workspace_api;
COMMIT;
