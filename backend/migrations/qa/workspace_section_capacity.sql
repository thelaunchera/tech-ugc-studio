-- Run as migration administrator; all synthetic writes roll back.
DO $$
DECLARE v record; got record; outcome record; n int; rev bigint; k text; mode boolean; original jsonb;
BEGIN
 SELECT w.payload,w.revision,o.auth_issuer,o.auth_subject,w.sections_only INTO STRICT v FROM ugc.workspaces w JOIN ugc.owners o ON o.id=w.owner_id;
 IF v.sections_only THEN RAISE EXCEPTION 'Run QA on a compatibility workspace'; END IF;
 original:=v.payload; rev:=v.revision;
 BEGIN
 FOR n IN 1..3 LOOP
  k:='__qa_capacity_'||n;
  SELECT * INTO STRICT outcome FROM ugc.patch_workspace(v.auth_issuer,v.auth_subject,jsonb_build_object(k,jsonb_build_object('start',0,'remove',0,'items',jsonb_build_array(jsonb_build_object('probe',repeat('x',750000))))),rev);
  IF NOT outcome.saved OR outcome.revision<>rev+1 THEN RAISE EXCEPTION 'Patch failed'; END IF;
  rev:=outcome.revision;
 END LOOP;
 SELECT * INTO STRICT got FROM ugc.read_workspace(v.auth_issuer,v.auth_subject);
 SELECT sections_only INTO STRICT mode FROM ugc.workspaces;
 IF NOT mode OR octet_length(got.payload::text)<=2000000 OR got.revision<>rev THEN RAISE EXCEPTION 'Overflow not supported'; END IF;
 IF ((got.payload::jsonb->'records')-ARRAY['__qa_capacity_1','__qa_capacity_2','__qa_capacity_3']::text[]) IS DISTINCT FROM (original->'records') THEN RAISE EXCEPTION 'Existing records altered'; END IF;
 SELECT * INTO STRICT outcome FROM ugc.patch_workspace(v.auth_issuer,v.auth_subject,'{"__qa_capacity_1":{"start":0,"remove":1,"items":[{"probe":"changed"}]}}',rev-1);
 IF outcome.saved THEN RAISE EXCEPTION 'Stale write accepted'; END IF;
 SELECT * INTO STRICT outcome FROM ugc.patch_workspace(v.auth_issuer,v.auth_subject,'{"__qa_capacity_1":{"start":0,"remove":1,"items":[{"probe":"changed"}]}}',rev);
 IF NOT outcome.saved THEN RAISE EXCEPTION 'Edit overflow failed'; END IF;
 SELECT * INTO STRICT got FROM ugc.read_workspace(v.auth_issuer,v.auth_subject);
 IF got.payload#>>'{records,__qa_capacity_1,0,probe}'<>'changed' THEN RAISE EXCEPTION 'Changed record missing'; END IF;
 SELECT sections_only INTO STRICT mode FROM ugc.workspaces;
 IF mode THEN RAISE EXCEPTION 'Compatibility snapshot did not recover'; END IF;
 RAISE EXCEPTION 'qa rollback' USING ERRCODE='P1234';
 EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL;
 END;
 SELECT * INTO STRICT got FROM ugc.read_workspace(v.auth_issuer,v.auth_subject);
 IF got.payload IS DISTINCT FROM original OR got.revision<>v.revision THEN RAISE EXCEPTION 'Rollback mismatch'; END IF;
END $$;