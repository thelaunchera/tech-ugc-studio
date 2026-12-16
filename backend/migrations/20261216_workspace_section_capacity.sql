-- Canonical section writes can grow beyond the legacy snapshot limit.
-- Keep the compatibility snapshot while it fits; retain it as a checkpoint on overflow.
BEGIN;
LOCK TABLE ugc.workspaces IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE ugc.workspaces ADD COLUMN IF NOT EXISTS sections_only boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION ugc.sync_workspace_sections() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
 IF NEW.sections_only THEN
   IF TG_OP='UPDATE' AND NEW.payload IS DISTINCT FROM OLD.payload THEN
     RAISE EXCEPTION 'Use workspace API for section-backed records' USING ERRCODE='22023';
   END IF;
   RETURN NEW;
 END IF;
 IF jsonb_typeof(NEW.payload->'records')='object' THEN
   INSERT INTO ugc.workspace_sections AS s(owner_id,section,records)
   SELECT NEW.owner_id,k,v FROM jsonb_each(NEW.payload->'records') e(k,v) WHERE jsonb_typeof(v)='array'
   ON CONFLICT(owner_id,section) DO UPDATE SET records=EXCLUDED.records WHERE s.records IS DISTINCT FROM EXCLUDED.records;
   DELETE FROM ugc.workspace_sections s WHERE s.owner_id=NEW.owner_id AND NOT EXISTS
     (SELECT 1 FROM jsonb_each(NEW.payload->'records') e(k,v) WHERE e.k=s.section AND jsonb_typeof(e.v)='array');
 ELSE
   DELETE FROM ugc.workspace_sections WHERE owner_id=NEW.owner_id;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION ugc.read_workspace(p_issuer text,p_subject text)
RETURNS TABLE(payload jsonb,revision bigint)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT CASE WHEN w.sections_only OR (jsonb_typeof(w.payload->'records')='object'
 AND NOT EXISTS(SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(w.payload->'records')='object' THEN w.payload->'records' ELSE '{}'::jsonb END) e(k,v) WHERE jsonb_typeof(v)<>'array'))
 THEN jsonb_set(w.payload,'{records}',coalesce((SELECT jsonb_object_agg(s.section,s.records) FROM ugc.workspace_sections s WHERE s.owner_id=w.owner_id),'{}'::jsonb))
 ELSE coalesce(w.payload,'{}'::jsonb) END,coalesce(w.revision,0::bigint)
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
   UPDATE ugc.workspaces AS w SET payload=p_payload,sections_only=false,revision=w.revision+1,updated_at=now()
   WHERE w.owner_id=v_owner AND w.revision=p_revision RETURNING w.revision INTO v_revision;
 END IF;
 IF FOUND THEN RETURN QUERY SELECT true,v_revision; RETURN; END IF;
 SELECT w.revision INTO v_revision FROM ugc.workspaces w WHERE w.owner_id=v_owner;
 RETURN QUERY SELECT false,coalesce(v_revision,0::bigint);
END $$;
CREATE OR REPLACE FUNCTION ugc.patch_workspace(p_issuer text,p_subject text,p_patch jsonb,p_revision bigint)
RETURNS TABLE(saved boolean,revision bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_owner uuid; v_revision bigint; v_payload jsonb; v_key text; v_op jsonb; v_old jsonb; v_new jsonb; v_start int; v_remove int; v_snapshot jsonb; v_only boolean; v_bytes bigint;
BEGIN
 IF p_revision IS NULL OR p_revision<1 OR p_patch IS NULL OR jsonb_typeof(p_patch)<>'object' OR p_patch='{}'::jsonb OR octet_length(p_patch::text)>2000000
 THEN RAISE EXCEPTION 'Invalid workspace patch' USING ERRCODE='22023'; END IF;
 SELECT o.id INTO v_owner FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT w.payload,w.revision,w.sections_only INTO v_payload,v_revision,v_only FROM ugc.workspaces w WHERE w.owner_id=v_owner FOR UPDATE;
 IF NOT FOUND OR v_revision<>p_revision THEN RETURN QUERY SELECT false,coalesce(v_revision,0::bigint); RETURN; END IF;
 IF NOT v_only AND (jsonb_typeof(v_payload->'records') IS DISTINCT FROM 'object' OR EXISTS(
 SELECT 1 FROM jsonb_each(CASE WHEN jsonb_typeof(v_payload->'records')='object' THEN v_payload->'records' ELSE '{}'::jsonb END) e(k,v) WHERE jsonb_typeof(v)<>'array'))
 THEN RAISE EXCEPTION 'Invalid workspace' USING ERRCODE='22023'; END IF;
 FOR v_key,v_op IN SELECT k,v FROM jsonb_each(p_patch) e(k,v) LOOP
  IF length(v_key)<1 OR length(v_key)>128 OR v_key IN ('__proto__','constructor','prototype') THEN RAISE EXCEPTION 'Invalid section' USING ERRCODE='22023'; END IF;
  IF v_op='null'::jsonb THEN DELETE FROM ugc.workspace_sections s WHERE s.owner_id=v_owner AND s.section=v_key; CONTINUE; END IF;
  IF jsonb_typeof(v_op) IS DISTINCT FROM 'object' OR jsonb_typeof(v_op->'items') IS DISTINCT FROM 'array'
   OR coalesce(v_op->>'start','') !~ '^[0-9]{1,8}$' OR coalesce(v_op->>'remove','') !~ '^[0-9]{1,8}$'
   OR (SELECT count(*) FROM jsonb_object_keys(v_op))<>3 THEN RAISE EXCEPTION 'Invalid record patch' USING ERRCODE='22023'; END IF;
  v_start:=(v_op->>'start')::int; v_remove:=(v_op->>'remove')::int;
  SELECT s.records INTO v_old FROM ugc.workspace_sections s WHERE s.owner_id=v_owner AND s.section=v_key;
  v_old:=coalesce(v_old,'[]'::jsonb);
  IF v_start>jsonb_array_length(v_old) OR v_remove>jsonb_array_length(v_old)-v_start THEN RAISE EXCEPTION 'Invalid record range' USING ERRCODE='22023'; END IF;
  SELECT coalesce(jsonb_agg(item ORDER BY position),'[]'::jsonb) INTO v_new FROM (
   SELECT value AS item,ordinality AS position FROM jsonb_array_elements(v_old) WITH ORDINALITY WHERE ordinality<=v_start
   UNION ALL SELECT value,v_start+ordinality FROM jsonb_array_elements(v_op->'items') WITH ORDINALITY
   UNION ALL SELECT value,ordinality-v_remove+jsonb_array_length(v_op->'items') FROM jsonb_array_elements(v_old) WITH ORDINALITY WHERE ordinality>v_start+v_remove
  ) q;
  IF octet_length(v_new::text)>2000000 THEN RAISE EXCEPTION 'Section exceeds capacity' USING ERRCODE='22023'; END IF;
  INSERT INTO ugc.workspace_sections AS s(owner_id,section,records) VALUES(v_owner,v_key,v_new)
  ON CONFLICT(owner_id,section) DO UPDATE SET records=EXCLUDED.records WHERE s.records IS DISTINCT FROM EXCLUDED.records;
 END LOOP;
 -- Only rebuild the legacy checkpoint if a conservative size estimate fits.
 SELECT coalesce(sum(octet_length(s.records::text)+octet_length(to_jsonb(s.section)::text)+4),0) INTO v_bytes
 FROM ugc.workspace_sections s WHERE s.owner_id=v_owner;
 IF v_bytes+octet_length((v_payload-'records')::text)+32<=2000000 THEN
  SELECT jsonb_set(v_payload,'{records}',coalesce(jsonb_object_agg(s.section,s.records),'{}'::jsonb)) INTO v_snapshot
  FROM ugc.workspace_sections s WHERE s.owner_id=v_owner;
 END IF;
 IF v_snapshot IS NOT NULL AND octet_length(v_snapshot::text)<=2000000 THEN
  UPDATE ugc.workspaces AS w SET payload=v_snapshot,sections_only=false,revision=w.revision+1,updated_at=now() WHERE w.owner_id=v_owner RETURNING w.revision INTO v_revision;
 ELSE
  UPDATE ugc.workspaces AS w SET sections_only=true,revision=w.revision+1,updated_at=now() WHERE w.owner_id=v_owner RETURNING w.revision INTO v_revision;
 END IF;
 RETURN QUERY SELECT true,v_revision;
END $$;
COMMIT;
