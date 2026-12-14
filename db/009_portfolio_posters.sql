BEGIN;
CREATE OR REPLACE FUNCTION ugc.check_portfolio_poster(p_issuer text,p_subject text,p_video uuid,p_photo uuid)
RETURNS TABLE(media_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.id FROM ugc.owners o JOIN ugc.portfolio_publications p ON p.owner_id=o.id
 JOIN ugc.media m ON m.owner_id=o.id JOIN ugc.native_media n ON n.media_id=m.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND p.media_id=p_video AND p.kind='video'
 AND m.id=p_photo AND m.state='verified' AND m.mime_type IN ('image/jpeg','image/png','image/webp')
$$;
CREATE OR REPLACE FUNCTION ugc.read_portfolio_poster(p_issuer text,p_subject text,p_video uuid,p_photo uuid)
RETURNS TABLE(mime_type text,payload text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.mime_type,encode(n.payload,'base64') FROM ugc.owners o JOIN ugc.creator_portfolio_settings s ON s.owner_id=o.id
 JOIN ugc.media m ON m.owner_id=o.id JOIN ugc.native_media n ON n.media_id=m.id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_photo
 AND s.settings->'mediaPresentation'->(p_video::text)->>'posterId'=p_photo::text
 AND EXISTS(SELECT 1 FROM ugc.check_portfolio_poster(p_issuer,p_subject,p_video,p_photo))
$$;
REVOKE ALL ON FUNCTION ugc.check_portfolio_poster(text,text,uuid,uuid),ugc.read_portfolio_poster(text,text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.check_portfolio_poster(text,text,uuid,uuid),ugc.read_portfolio_poster(text,text,uuid,uuid) TO ugc_worker;
COMMIT;
