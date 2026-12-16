-- Additive migration: only published visible sticker assets can be served publicly.
CREATE OR REPLACE FUNCTION ugc.read_hero_sticker(p_issuer text,p_subject text,p_photo uuid)
RETURNS TABLE(mime_type text,payload text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
 SELECT m.mime_type,encode(n.payload,'base64')
 FROM ugc.owners o
 JOIN ugc.creator_portfolio_settings s ON s.owner_id=o.id
 JOIN ugc.media m ON m.owner_id=o.id
 JOIN ugc.native_media n ON n.media_id=m.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_photo
 AND m.state='verified' AND m.mime_type IN ('image/png','image/webp')
 AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.settings->'heroElements')='array' THEN s.settings->'heroElements' ELSE '[]'::jsonb END) AS e
 WHERE e->>'type'='sticker' AND e->>'mediaId'=p_photo::text AND e->'visible'='true'::jsonb)
$function$;
REVOKE ALL ON FUNCTION ugc.read_hero_sticker(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.read_hero_sticker(text,text,uuid) TO ugc_worker;
CREATE OR REPLACE FUNCTION ugc.check_hero_sticker(p_issuer text,p_subject text,p_photo uuid)
RETURNS TABLE(media_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
 SELECT m.id FROM ugc.owners o JOIN ugc.media m ON m.owner_id=o.id JOIN ugc.native_media n ON n.media_id=m.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_photo AND m.state='verified' AND m.mime_type IN ('image/png','image/webp')
$function$;
REVOKE ALL ON FUNCTION ugc.check_hero_sticker(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.check_hero_sticker(text,text,uuid) TO ugc_worker;
