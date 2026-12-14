BEGIN;
CREATE TABLE IF NOT EXISTS ugc.portfolio_portraits (
 owner_id uuid NOT NULL REFERENCES ugc.owners(id),
 slot text NOT NULL CHECK (slot IN ('hero','about')),
 media_id uuid NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,slot),
 FOREIGN KEY(owner_id,media_id) REFERENCES ugc.media(owner_id,id)
);
ALTER TABLE ugc.portfolio_portraits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ugc.portfolio_portraits FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.set_portfolio_portrait(p_issuer text,p_subject text,p_slot text,p_media uuid)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.portfolio_portraits AS p(owner_id,slot,media_id)
 SELECT m.owner_id,p_slot,m.id FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_media AND m.state='verified'
 AND p_slot IN ('hero','about') AND m.mime_type IN ('image/jpeg','image/png','image/webp')
 ON CONFLICT ON CONSTRAINT portfolio_portraits_pkey DO UPDATE SET media_id=excluded.media_id,published_at=now()
 RETURNING p.media_id
$$;
REVOKE ALL ON FUNCTION ugc.set_portfolio_portrait(text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.set_portfolio_portrait(text,text,text,uuid) TO ugc_worker;
CREATE OR REPLACE FUNCTION ugc.list_public_portfolio(p_issuer text,p_subject text)
RETURNS TABLE(media_id uuid,title text,category text,kind text,mime_type text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT x.media_id,x.title,x.category,x.kind,x.mime_type FROM (
 SELECT p.media_id,p.title,p.category,p.kind,m.mime_type,p.published_at FROM ugc.portfolio_publications p JOIN ugc.owners o ON o.id=p.owner_id JOIN ugc.media m ON m.id=p.media_id AND m.owner_id=p.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.state='verified'
 UNION ALL
 SELECT p.media_id,CASE p.slot WHEN 'hero' THEN 'Creator portrait' ELSE 'About me portrait' END,'Lifestyle',p.slot,m.mime_type,p.published_at FROM ugc.portfolio_portraits p JOIN ugc.owners o ON o.id=p.owner_id JOIN ugc.media m ON m.id=p.media_id AND m.owner_id=p.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.state='verified' AND m.mime_type IN ('image/jpeg','image/png','image/webp')
 ) x ORDER BY x.published_at DESC,x.media_id,x.kind
$$;
CREATE OR REPLACE FUNCTION ugc.read_public_portfolio_media(p_issuer text,p_subject text,p_media uuid)
RETURNS TABLE(drive_file_id text,mime_type text,size_bytes bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT m.drive_file_id,m.mime_type,m.size_bytes FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_media AND m.state='verified'
 AND (EXISTS(SELECT 1 FROM ugc.portfolio_publications p WHERE p.owner_id=m.owner_id AND p.media_id=m.id)
 OR (m.mime_type IN ('image/jpeg','image/png','image/webp') AND EXISTS(SELECT 1 FROM ugc.portfolio_portraits p WHERE p.owner_id=m.owner_id AND p.media_id=m.id)))
$$;
REVOKE ALL ON FUNCTION ugc.list_public_portfolio(text,text),ugc.read_public_portfolio_media(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.list_public_portfolio(text,text),ugc.read_public_portfolio_media(text,text,uuid) TO ugc_worker;
COMMIT;
