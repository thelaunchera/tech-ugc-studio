BEGIN;
CREATE TABLE IF NOT EXISTS ugc.portfolio_publications (
 media_id uuid PRIMARY KEY REFERENCES ugc.media(id),
 owner_id uuid NOT NULL REFERENCES ugc.owners(id),
 title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
 category text NOT NULL CHECK (category IN ('Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness')),
 kind text NOT NULL CHECK (kind IN ('video','photo','ai')),
 published_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ugc.portfolio_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.portfolio_publications FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.publish_portfolio_media(p_issuer text,p_subject text,p_media uuid,p_title text,p_category text,p_kind text)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.portfolio_publications AS pub(media_id,owner_id,title,category,kind)
 SELECT m.id,m.owner_id,btrim(p_title),p_category,p_kind FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_media AND m.state='verified'
 AND length(btrim(p_title)) BETWEEN 1 AND 120
 AND p_category IN ('Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness')
 AND ((p_kind='video' AND m.mime_type IN ('video/mp4','video/webm','video/quicktime')) OR (p_kind IN ('photo','ai') AND m.mime_type IN ('image/jpeg','image/png','image/webp')))
 ON CONFLICT ON CONSTRAINT portfolio_publications_pkey DO UPDATE SET title=excluded.title,category=excluded.category,kind=excluded.kind,published_at=now()
 WHERE pub.owner_id=excluded.owner_id RETURNING pub.media_id
$$;
CREATE OR REPLACE FUNCTION ugc.unpublish_portfolio_media(p_issuer text,p_subject text,p_media uuid)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 DELETE FROM ugc.portfolio_publications p USING ugc.owners o WHERE p.owner_id=o.id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND p.media_id=p_media RETURNING p.media_id
$$;
CREATE OR REPLACE FUNCTION ugc.list_public_portfolio(p_issuer text,p_subject text)
RETURNS TABLE(media_id uuid,title text,category text,kind text,mime_type text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT p.media_id,p.title,p.category,p.kind,m.mime_type FROM ugc.portfolio_publications p JOIN ugc.owners o ON o.id=p.owner_id JOIN ugc.media m ON m.id=p.media_id AND m.owner_id=p.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.state='verified' ORDER BY p.published_at DESC,p.media_id
$$;
CREATE OR REPLACE FUNCTION ugc.read_public_portfolio_media(p_issuer text,p_subject text,p_media uuid)
RETURNS TABLE(drive_file_id text,mime_type text,size_bytes bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.drive_file_id,m.mime_type,m.size_bytes FROM ugc.portfolio_publications p JOIN ugc.owners o ON o.id=p.owner_id JOIN ugc.media m ON m.id=p.media_id AND m.owner_id=p.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND p.media_id=p_media AND m.state='verified'
$$;
REVOKE ALL ON FUNCTION ugc.publish_portfolio_media(text,text,uuid,text,text,text),ugc.unpublish_portfolio_media(text,text,uuid),ugc.list_public_portfolio(text,text),ugc.read_public_portfolio_media(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.publish_portfolio_media(text,text,uuid,text,text,text),ugc.unpublish_portfolio_media(text,text,uuid),ugc.list_public_portfolio(text,text),ugc.read_public_portfolio_media(text,text,uuid) TO ugc_worker;
COMMIT;
