BEGIN;
-- Native media uses the existing owner-bound metadata and publication tables.
-- A bounded allocation avoids unapproved storage expansion.
CREATE TABLE IF NOT EXISTS ugc.native_media (
 media_id uuid PRIMARY KEY REFERENCES ugc.media(id),
 payload bytea NOT NULL CHECK(octet_length(payload) BETWEEN 1 AND 16777216),
 checksum text GENERATED ALWAYS AS (md5(payload)) STORED
);
ALTER TABLE ugc.native_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.native_media FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.save_native_media(p_issuer text,p_subject text,p_name text,p_mime text,p_base64 text)
RETURNS TABLE(media_id uuid,filename text,mime_type text,size_bytes bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE oid uuid; mid uuid; bytes bytea; used bigint;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject FOR UPDATE;
 IF oid IS NULL OR length(p_name) NOT BETWEEN 1 AND 255 OR p_mime NOT IN ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime') OR length(p_base64)>22369624 THEN RETURN; END IF;
 bytes:=decode(p_base64,'base64');
 IF octet_length(bytes) NOT BETWEEN 1 AND 16777216 THEN RETURN; END IF;
 SELECT m.id INTO mid FROM ugc.media m JOIN ugc.native_media n ON n.media_id=m.id WHERE m.owner_id=oid AND m.state='verified' AND m.mime_type=p_mime AND n.checksum=md5(bytes) AND n.payload=bytes LIMIT 1;
 IF mid IS NULL THEN
  SELECT coalesce(sum(octet_length(n.payload)),0) INTO used FROM ugc.native_media n JOIN ugc.media m ON m.id=n.media_id WHERE m.owner_id=oid;
  IF used+octet_length(bytes)>67108864 THEN RETURN; END IF;
  mid:=gen_random_uuid();
  INSERT INTO ugc.media(id,owner_id,drive_file_id,filename,mime_type,size_bytes,state) VALUES(mid,oid,'native-'||mid::text,p_name,p_mime,octet_length(bytes),'verified');
  INSERT INTO ugc.native_media(media_id,payload) VALUES(mid,bytes);
 END IF;
 RETURN QUERY SELECT m.id,m.filename,m.mime_type,m.size_bytes FROM ugc.media m WHERE m.id=mid;
END $$;
CREATE OR REPLACE FUNCTION ugc.read_native_media(p_issuer text,p_subject text,p_key text,p_public boolean)
RETURNS TABLE(payload text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT encode(n.payload,'base64') FROM ugc.native_media n JOIN ugc.media m ON m.id=n.media_id JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.drive_file_id=p_key AND m.state='verified'
 AND (NOT p_public OR EXISTS(SELECT 1 FROM ugc.portfolio_publications p WHERE p.media_id=m.id AND p.owner_id=m.owner_id) OR EXISTS(SELECT 1 FROM ugc.portfolio_portraits p WHERE p.media_id=m.id AND p.owner_id=m.owner_id))
$$;
REVOKE ALL ON FUNCTION ugc.save_native_media(text,text,text,text,text),ugc.read_native_media(text,text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.save_native_media(text,text,text,text,text),ugc.read_native_media(text,text,text,boolean) TO ugc_worker;
COMMIT;