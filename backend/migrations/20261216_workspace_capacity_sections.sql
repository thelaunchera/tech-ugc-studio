-- Expand private workspace capacity and index its sections without changing the API contract.
-- Run as migration administrator, in one transaction. The legacy snapshot is retained for compatibility.
BEGIN;
LOCK TABLE ugc.workspaces IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE ugc.workspaces DROP CONSTRAINT workspaces_payload_check,
 ADD CONSTRAINT workspaces_payload_check CHECK (jsonb_typeof(payload)='object' AND octet_length(payload::text)<=2000000);
CREATE TABLE IF NOT EXISTS ugc.workspace_sections (
 owner_id uuid NOT NULL REFERENCES ugc.workspaces(owner_id) ON DELETE CASCADE,
 section text NOT NULL,
 records jsonb NOT NULL CHECK (jsonb_typeof(records)='array'),
 PRIMARY KEY(owner_id,section)
);
ALTER TABLE ugc.workspace_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc.workspace_sections FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_sections_executor ON ugc.workspace_sections FOR ALL TO ugc_workspace_executor USING (true) WITH CHECK (true);
GRANT SELECT,INSERT,UPDATE,DELETE ON ugc.workspace_sections TO ugc_workspace_executor;
REVOKE ALL ON ugc.workspace_sections FROM PUBLIC,ugc_workspace_api;
CREATE OR REPLACE FUNCTION ugc.sync_workspace_sections() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF jsonb_typeof(NEW.payload->'records')='object' THEN
   INSERT INTO ugc.workspace_sections AS s(owner_id,section,records)
   SELECT NEW.owner_id,k,v FROM jsonb_each(NEW.payload->'records') AS e(k,v) WHERE jsonb_typeof(v)='array'
   ON CONFLICT(owner_id,section) DO UPDATE SET records=EXCLUDED.records WHERE s.records IS DISTINCT FROM EXCLUDED.records;
   DELETE FROM ugc.workspace_sections s WHERE s.owner_id=NEW.owner_id AND NOT EXISTS
     (SELECT 1 FROM jsonb_each(NEW.payload->'records') e(k,v) WHERE e.k=s.section AND jsonb_typeof(e.v)='array');
 ELSE
   DELETE FROM ugc.workspace_sections WHERE owner_id=NEW.owner_id;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION ugc.sync_workspace_sections() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.sync_workspace_sections() TO ugc_workspace_executor;
CREATE TRIGGER workspace_sections_sync AFTER INSERT OR UPDATE OF payload ON ugc.workspaces
 FOR EACH ROW EXECUTE FUNCTION ugc.sync_workspace_sections();
INSERT INTO ugc.workspace_sections(owner_id,section,records)
 SELECT w.owner_id,k,v FROM ugc.workspaces w CROSS JOIN LATERAL jsonb_each(
 CASE WHEN jsonb_typeof(w.payload->'records')='object' THEN w.payload->'records' ELSE '{}'::jsonb END) e(k,v)
 WHERE jsonb_typeof(v)='array' ON CONFLICT(owner_id,section) DO UPDATE SET records=EXCLUDED.records;
CREATE OR REPLACE FUNCTION ugc.read_workspace(p_issuer text,p_subject text)
RETURNS TABLE(payload jsonb,revision bigint)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN jsonb_typeof(w.payload->'records')='object'
  AND NOT EXISTS (SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(w.payload->'records')='object' THEN w.payload->'records' ELSE '{}'::jsonb END) e(k,v) WHERE jsonb_typeof(v)<>'array')
  THEN jsonb_set(w.payload,'{records}',coalesce((SELECT jsonb_object_agg(s.section,s.records) FROM ugc.workspace_sections s WHERE s.owner_id=w.owner_id),'{}'::jsonb))
  ELSE coalesce(w.payload,'{}'::jsonb) END,
 coalesce(w.revision,0::bigint)
 FROM ugc.owners o LEFT JOIN ugc.workspaces w ON w.owner_id=o.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject
$$;
CREATE OR REPLACE FUNCTION ugc.save_workspace(p_issuer text,p_subject text,p_payload jsonb,p_revision bigint)
RETURNS TABLE(saved boolean,revision bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_owner uuid; v_revision bigint;
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_payload IS NULL OR jsonb_typeof(p_payload)<>'object' OR octet_length(p_payload::text)>2000000
 THEN RAISE EXCEPTION 'Invalid workspace' USING ERRCODE='22023'; END IF;
 SELECT o.id INTO v_owner FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF NOT FOUND THEN RETURN; END IF;
 IF p_revision=0 THEN
   INSERT INTO ugc.workspaces AS w(owner_id,payload,revision) VALUES(v_owner,p_payload,1)
   ON CONFLICT(owner_id) DO NOTHING RETURNING w.revision INTO v_revision;
 ELSE
   UPDATE ugc.workspaces AS w SET payload=p_payload,revision=w.revision+1,updated_at=now()
   WHERE w.owner_id=v_owner AND w.revision=p_revision RETURNING w.revision INTO v_revision;
 END IF;
 IF FOUND THEN RETURN QUERY SELECT true,v_revision; RETURN; END IF;
 SELECT w.revision INTO v_revision FROM ugc.workspaces w WHERE w.owner_id=v_owner;
 RETURN QUERY SELECT false,coalesce(v_revision,0::bigint);
END $$;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM ugc.workspaces w WHERE jsonb_typeof(w.payload->'records')='object'
 AND NOT EXISTS(SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(w.payload->'records')='object' THEN w.payload->'records' ELSE '{}'::jsonb END) e(k,v) WHERE jsonb_typeof(v)<>'array')
 AND w.payload->'records' IS DISTINCT FROM coalesce((SELECT jsonb_object_agg(s.section,s.records) FROM ugc.workspace_sections s WHERE s.owner_id=w.owner_id),'{}'::jsonb))
 THEN RAISE EXCEPTION 'Workspace migration mismatch'; END IF;
END $$;
COMMIT;
