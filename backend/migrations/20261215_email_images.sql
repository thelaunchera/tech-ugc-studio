CREATE TABLE IF NOT EXISTS ugc.email_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES ugc.owners(id), mime text NOT NULL CHECK(mime IN ('image/png','image/jpeg','image/webp')), payload text NOT NULL CHECK(length(payload) BETWEEN 12 AND 1400000), digest text NOT NULL CHECK(length(digest)=64), created_at timestamptz NOT NULL DEFAULT now(), visible_until timestamptz, UNIQUE(owner_id,digest)
);
REVOKE ALL ON ugc.email_images FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.store_email_image(p_issuer text,p_subject text,p_mime text,p_payload text,p_digest text) RETURNS TABLE(image_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
DECLARE oid uuid; existing uuid;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF oid IS NULL THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(oid::text,482));
 SELECT i.id INTO existing FROM ugc.email_images i WHERE i.owner_id=oid AND i.digest=p_digest;
 IF existing IS NOT NULL THEN RETURN QUERY SELECT existing; RETURN; END IF;
 IF (SELECT coalesce(sum(length(i.payload)),0) FROM ugc.email_images i WHERE i.owner_id=oid)+length(p_payload)>16000000 THEN RETURN; END IF;
 RETURN QUERY INSERT INTO ugc.email_images AS i(owner_id,mime,payload,digest) VALUES(oid,p_mime,p_payload,p_digest) RETURNING i.id;
END $$;
CREATE OR REPLACE FUNCTION ugc.read_email_image(p_issuer text,p_subject text,p_id uuid,p_public boolean) RETURNS TABLE(mime text,payload text) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 SELECT i.mime,i.payload FROM ugc.email_images i JOIN ugc.owners o ON o.id=i.owner_id WHERE i.id=p_id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND (NOT p_public OR i.visible_until>now()) $$;
CREATE OR REPLACE FUNCTION ugc.share_email_image(p_issuer text,p_subject text,p_id uuid) RETURNS TABLE(image_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 UPDATE ugc.email_images i SET visible_until=now()+interval '90 days' FROM ugc.owners o WHERE i.id=p_id AND i.owner_id=o.id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject RETURNING i.id $$;
REVOKE ALL ON FUNCTION ugc.store_email_image(text,text,text,text,text),ugc.read_email_image(text,text,uuid,boolean),ugc.share_email_image(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.store_email_image(text,text,text,text,text),ugc.read_email_image(text,text,uuid,boolean),ugc.share_email_image(text,text,uuid) TO ugc_worker;
