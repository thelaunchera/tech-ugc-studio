BEGIN;
CREATE OR REPLACE FUNCTION ugc.replace_portfolio_video(p_issuer text,p_subject text,p_old uuid,p_new uuid)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 UPDATE ugc.portfolio_publications p SET media_id=m.id
 FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE p.owner_id=o.id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject
 AND p.media_id=p_old AND p.kind='video' AND m.id=p_new AND m.state='verified'
 AND m.mime_type IN ('video/mp4','video/webm','video/quicktime') AND p_old<>p_new
 AND NOT EXISTS(SELECT 1 FROM ugc.portfolio_publications existing WHERE existing.media_id=p_new)
 RETURNING p.media_id
$$;
REVOKE ALL ON FUNCTION ugc.replace_portfolio_video(text,text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.replace_portfolio_video(text,text,uuid,uuid) TO ugc_worker;
COMMIT;
