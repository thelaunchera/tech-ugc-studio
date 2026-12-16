BEGIN;
CREATE OR REPLACE FUNCTION ugc.patch_workspace(p_issuer text,p_subject text,p_patch jsonb,p_revision bigint)
RETURNS TABLE(saved boolean,revision bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_owner uuid; v_revision bigint; v_payload jsonb; v_records jsonb; v_key text; v_op jsonb; v_old jsonb; v_new jsonb; v_start int; v_remove int;
BEGIN
 IF p_revision IS NULL OR p_revision<1 OR p_patch IS NULL OR jsonb_typeof(p_patch)<>'object' OR p_patch='{}'::jsonb OR octet_length(p_patch::text)>2000000
 THEN RAISE EXCEPTION 'Invalid workspace patch' USING ERRCODE='22023'; END IF;
 SELECT o.id INTO v_owner FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT w.payload,w.revision INTO v_payload,v_revision FROM ugc.workspaces w WHERE w.owner_id=v_owner FOR UPDATE;
 IF NOT FOUND OR v_revision<>p_revision THEN RETURN QUERY SELECT false,coalesce(v_revision,0::bigint); RETURN; END IF;
 v_records:=v_payload->'records';
 IF jsonb_typeof(v_records) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid workspace' USING ERRCODE='22023'; END IF;
 FOR v_key,v_op IN SELECT k,v FROM jsonb_each(p_patch) e(k,v) LOOP
  IF length(v_key)<1 OR length(v_key)>128 OR v_key IN ('__proto__','constructor','prototype') THEN RAISE EXCEPTION 'Invalid section' USING ERRCODE='22023'; END IF;
  IF v_op='null'::jsonb THEN v_records:=v_records-v_key; CONTINUE; END IF;
  IF jsonb_typeof(v_op) IS DISTINCT FROM 'object' OR jsonb_typeof(v_op->'items') IS DISTINCT FROM 'array'
   OR coalesce(v_op->>'start','') !~ '^[0-9]{1,8}$' OR coalesce(v_op->>'remove','') !~ '^[0-9]{1,8}$'
   OR (SELECT count(*) FROM jsonb_object_keys(v_op))<>3 THEN RAISE EXCEPTION 'Invalid record patch' USING ERRCODE='22023'; END IF;
  v_start:=(v_op->>'start')::int; v_remove:=(v_op->>'remove')::int;
  v_old:=coalesce(v_records->v_key,'[]'::jsonb);
  IF jsonb_typeof(v_old)<>'array' OR v_start>jsonb_array_length(v_old) OR v_remove>jsonb_array_length(v_old)-v_start THEN RAISE EXCEPTION 'Invalid record range' USING ERRCODE='22023'; END IF;
  SELECT coalesce(jsonb_agg(item ORDER BY position),'[]'::jsonb) INTO v_new FROM (
   SELECT value AS item, ordinality AS position FROM jsonb_array_elements(v_old) WITH ORDINALITY WHERE ordinality<=v_start
   UNION ALL SELECT value, v_start+ordinality FROM jsonb_array_elements(v_op->'items') WITH ORDINALITY
   UNION ALL SELECT value, ordinality-v_remove+jsonb_array_length(v_op->'items') FROM jsonb_array_elements(v_old) WITH ORDINALITY WHERE ordinality>v_start+v_remove
  ) q;
  v_records:=jsonb_set(v_records,ARRAY[v_key],v_new,true);
 END LOOP;
 RETURN QUERY SELECT * FROM ugc.save_workspace(p_issuer,p_subject,jsonb_set(v_payload,'{records}',v_records),p_revision);
END $$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.patch_workspace(text,text,jsonb,bigint) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.patch_workspace(text,text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.patch_workspace(text,text,jsonb,bigint) TO ugc_workspace_api;
COMMIT;
