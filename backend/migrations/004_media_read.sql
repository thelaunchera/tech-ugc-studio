BEGIN;
CREATE FUNCTION ugc.list_media(p_issuer text,p_subject text,p_offset integer DEFAULT 0)
RETURNS TABLE(media_id uuid,filename text,mime_type text,size_bytes bigint,created_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.id,m.filename,m.mime_type,m.size_bytes,m.created_at
 FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.state='verified'
 ORDER BY m.created_at DESC,m.id DESC LIMIT 51 OFFSET greatest(0,least(p_offset,10000))
$$;
CREATE FUNCTION ugc.read_media(p_issuer text,p_subject text,p_media uuid)
RETURNS TABLE(drive_file_id text,filename text,mime_type text,size_bytes bigint)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.drive_file_id,m.filename,m.mime_type,m.size_bytes
 FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_media AND m.state='verified'
$$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.list_media(text,text,integer) OWNER TO ugc_workspace_executor;
ALTER FUNCTION ugc.read_media(text,text,uuid) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.list_media(text,text,integer),ugc.read_media(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.list_media(text,text,integer),ugc.read_media(text,text,uuid) TO ugc_workspace_api;
COMMIT;
