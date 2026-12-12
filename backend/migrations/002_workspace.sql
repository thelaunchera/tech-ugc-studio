-- Dedicated UGC database only. Run as migration administrator.
BEGIN;
CREATE ROLE ugc_workspace_executor NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE ugc_workspace_api NOLOGIN NOSUPERUSER NOBYPASSRLS;
-- PostgreSQL 16+ grants role creators ADMIN only. Migration owner needs SET and INHERIT for function ownership and grants.
GRANT ugc_workspace_executor TO CURRENT_USER WITH SET TRUE, INHERIT TRUE;
GRANT USAGE ON SCHEMA ugc TO ugc_workspace_executor, ugc_workspace_api;
GRANT SELECT ON ugc.owners TO ugc_workspace_executor;
GRANT SELECT, INSERT, UPDATE ON ugc.workspaces TO ugc_workspace_executor;
CREATE POLICY owner_lookup_executor ON ugc.owners FOR SELECT TO ugc_workspace_executor USING (true);
CREATE POLICY workspace_executor ON ugc.workspaces FOR ALL TO ugc_workspace_executor USING (true) WITH CHECK (true);
CREATE FUNCTION ugc.read_workspace(p_issuer text, p_subject text)
RETURNS TABLE(payload jsonb, revision bigint)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog
AS $$
 SELECT coalesce(w.payload,'{}'::jsonb), coalesce(w.revision,0::bigint)
 FROM ugc.owners o LEFT JOIN ugc.workspaces w ON w.owner_id=o.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject
$$;
CREATE FUNCTION ugc.save_workspace(p_issuer text,p_subject text,p_payload jsonb,p_revision bigint)
RETURNS TABLE(saved boolean, revision bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog
AS $$
DECLARE v_owner uuid; v_revision bigint;
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_payload IS NULL
 OR jsonb_typeof(p_payload)<>'object' OR octet_length(p_payload::text)>200000
 THEN RAISE EXCEPTION 'Invalid workspace' USING ERRCODE='22023'; END IF;
 SELECT o.id INTO v_owner FROM ugc.owners o
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF NOT FOUND THEN RETURN; END IF;
 IF p_revision=0 THEN
   INSERT INTO ugc.workspaces AS w(owner_id,payload,revision)
   VALUES(v_owner,p_payload,1)
   ON CONFLICT(owner_id) DO NOTHING RETURNING w.revision INTO v_revision;
 ELSE
   UPDATE ugc.workspaces AS w SET payload=p_payload,revision=w.revision+1,updated_at=now()
   WHERE w.owner_id=v_owner AND w.revision=p_revision
   RETURNING w.revision INTO v_revision;
 END IF;
 IF FOUND THEN RETURN QUERY SELECT true,v_revision; RETURN; END IF;
 SELECT w.revision INTO v_revision FROM ugc.workspaces w WHERE w.owner_id=v_owner;
 RETURN QUERY SELECT false,coalesce(v_revision,0::bigint);
END $$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.read_workspace(text,text) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.save_workspace(text,text,jsonb,bigint) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.read_workspace(text,text), ugc.save_workspace(text,text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.read_workspace(text,text), ugc.save_workspace(text,text,jsonb,bigint) TO ugc_workspace_api;
-- Provision a separate login with membership in ugc_workspace_api only.
-- Seed the verified owner through a separate administrator-only process.
-- Never grant the Worker executor membership or direct table privileges.
COMMIT;
