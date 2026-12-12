BEGIN;
CREATE TABLE ugc.upload_grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES ugc.owners(id),
 marker uuid NOT NULL UNIQUE,
 filename text NOT NULL CHECK(length(filename) BETWEEN 1 AND 255),
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm')),
 size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 104857600),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '60 minutes',
 consumed_at timestamptz,
 media_id uuid,
 FOREIGN KEY(owner_id,media_id) REFERENCES ugc.media(owner_id,id)
);
CREATE INDEX upload_grants_owner_time ON ugc.upload_grants(owner_id,created_at DESC);
ALTER TABLE ugc.upload_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc.upload_grants FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.upload_grants FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON ugc.upload_grants TO ugc_workspace_executor;
GRANT SELECT,INSERT ON ugc.media TO ugc_workspace_executor;
CREATE POLICY grant_executor ON ugc.upload_grants FOR ALL TO ugc_workspace_executor USING(true) WITH CHECK(true);
CREATE POLICY media_executor ON ugc.media FOR SELECT TO ugc_workspace_executor USING(true);
CREATE POLICY media_insert_executor ON ugc.media FOR INSERT TO ugc_workspace_executor WITH CHECK(state='verified');
CREATE FUNCTION ugc.create_upload_grant(p_issuer text,p_subject text,p_marker uuid,p_name text,p_mime text,p_size bigint)
RETURNS TABLE(grant_id uuid,expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE oid uuid;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF NOT FOUND THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(oid::text,0));
 IF (SELECT count(*) FROM ugc.upload_grants g WHERE g.owner_id=oid AND g.created_at>now()-interval '1 hour')>=20 THEN RETURN; END IF;
 RETURN QUERY INSERT INTO ugc.upload_grants AS g(owner_id,marker,filename,mime_type,size_bytes)
 VALUES(oid,p_marker,p_name,p_mime,p_size) RETURNING g.id,g.expires_at;
END $$;
CREATE FUNCTION ugc.read_upload_grant(p_issuer text,p_subject text,p_grant uuid)
RETURNS TABLE(marker uuid,name text,mime text,size bigint)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT g.marker,g.filename,g.mime_type,g.size_bytes FROM ugc.upload_grants g JOIN ugc.owners o ON o.id=g.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND g.id=p_grant AND (g.expires_at>now() OR g.consumed_at IS NOT NULL)
$$;
CREATE FUNCTION ugc.complete_upload_grant(p_issuer text,p_subject text,p_grant uuid,p_file text)
RETURNS TABLE(media_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE g ugc.upload_grants%ROWTYPE; mid uuid;
BEGIN
 IF p_file IS NULL OR p_file !~ '^[A-Za-z0-9_-]{1,200}$' THEN RETURN; END IF;
 SELECT u.* INTO g FROM ugc.upload_grants u JOIN ugc.owners o ON o.id=u.owner_id
 WHERE u.id=p_grant AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject FOR UPDATE OF u;
 IF NOT FOUND THEN RETURN; END IF;
 IF g.consumed_at IS NOT NULL THEN
   RETURN QUERY SELECT m.id FROM ugc.media m WHERE m.id=g.media_id AND m.drive_file_id=p_file AND m.owner_id=g.owner_id;
   RETURN;
 END IF;
 IF g.expires_at<=now() THEN RETURN; END IF;
 INSERT INTO ugc.media AS m(owner_id,drive_file_id,filename,mime_type,size_bytes,state)
 VALUES(g.owner_id,p_file,g.filename,g.mime_type,g.size_bytes,'verified')
 ON CONFLICT(drive_file_id) DO NOTHING RETURNING m.id INTO mid;
 IF mid IS NULL THEN RETURN; END IF;
 UPDATE ugc.upload_grants u SET consumed_at=now(),media_id=mid WHERE u.id=p_grant;
 RETURN QUERY SELECT mid;
END $$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.create_upload_grant(text,text,uuid,text,text,bigint) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.read_upload_grant(text,text,uuid) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.complete_upload_grant(text,text,uuid,text) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.create_upload_grant(text,text,uuid,text,text,bigint),ugc.read_upload_grant(text,text,uuid),ugc.complete_upload_grant(text,text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.create_upload_grant(text,text,uuid,text,text,bigint),ugc.read_upload_grant(text,text,uuid),ugc.complete_upload_grant(text,text,uuid,text) TO ugc_workspace_api;
COMMIT;
