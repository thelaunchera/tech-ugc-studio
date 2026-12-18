CREATE OR REPLACE FUNCTION ugc.read_native_media_range(p_issuer text,p_subject text,p_key text,p_public boolean,p_start integer,p_length integer)
RETURNS TABLE(payload text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
 SELECT encode(substring(n.payload FROM p_start+1 FOR p_length),'base64')
 FROM ugc.native_media n JOIN ugc.media m ON m.id=n.media_id JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.drive_file_id=p_key AND m.state='verified'
 AND p_start>=0 AND p_start<16777216 AND p_length BETWEEN 1 AND 16777216 AND p_start::bigint+p_length<=m.size_bytes
 AND (NOT p_public OR EXISTS(SELECT 1 FROM ugc.portfolio_publications p WHERE p.media_id=m.id AND p.owner_id=m.owner_id) OR EXISTS(SELECT 1 FROM ugc.portfolio_portraits p WHERE p.media_id=m.id AND p.owner_id=m.owner_id))
$function$;
REVOKE ALL ON FUNCTION ugc.read_native_media_range(text,text,text,boolean,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.read_native_media_range(text,text,text,boolean,integer,integer) TO ugc_worker;
