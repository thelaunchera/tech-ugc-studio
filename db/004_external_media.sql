BEGIN;
CREATE OR REPLACE FUNCTION ugc.register_external_media(p_issuer text,p_subject text,p_files jsonb)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.media AS m(owner_id,drive_file_id,filename,mime_type,size_bytes,state)
 SELECT o.id,f.id,f.name,f.mime,f.size,'verified'
 FROM ugc.owners o CROSS JOIN jsonb_to_recordset(CASE WHEN jsonb_typeof(p_files)='array' AND jsonb_array_length(p_files)<=100 THEN p_files ELSE '[]'::jsonb END) AS f(id text,name text,mime text,size bigint)
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject
 AND f.id ~ '^[A-Za-z0-9_-]{1,200}$' AND length(f.name) BETWEEN 1 AND 255
 AND f.mime IN ('image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm') AND f.size BETWEEN 1 AND 104857600
 ON CONFLICT(drive_file_id) DO NOTHING RETURNING m.id
$$;
REVOKE ALL ON FUNCTION ugc.register_external_media(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.register_external_media(text,text,jsonb) TO ugc_worker;
COMMIT;
