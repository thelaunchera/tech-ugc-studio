CREATE TABLE IF NOT EXISTS ugc.email_template_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES ugc.owners(id),template_key text NOT NULL CHECK(template_key='inquiry'),lang text NOT NULL CHECK(lang IN ('en','es')),template jsonb NOT NULL CHECK(jsonb_typeof(template)='object' AND octet_length(template::text)<=18000),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ugc.email_template_active (
 owner_id uuid NOT NULL REFERENCES ugc.owners(id),template_key text NOT NULL CHECK(template_key='inquiry'),lang text NOT NULL CHECK(lang IN ('en','es')),version_id uuid REFERENCES ugc.email_template_versions(id),PRIMARY KEY(owner_id,template_key,lang)
);
ALTER TABLE ugc.portfolio_inquiries ADD COLUMN IF NOT EXISTS ack_template_snapshot jsonb;
REVOKE ALL ON ugc.email_template_versions,ugc.email_template_active FROM PUBLIC,ugc_worker;
CREATE OR REPLACE FUNCTION ugc.activate_inquiry_template(p_issuer text,p_subject text,p_lang text,p_template jsonb) RETURNS TABLE(version_id uuid,activated_at timestamptz) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
DECLARE oid uuid; vid uuid; stamp timestamptz;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF oid IS NULL OR p_lang NOT IN ('en','es') OR jsonb_typeof(p_template) IS DISTINCT FROM 'object' OR p_template->>'template' IS DISTINCT FROM 'inquiry' OR p_template->>'lang' IS DISTINCT FROM p_lang THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(oid::text,483));
 IF (SELECT count(*) FROM ugc.email_template_versions v WHERE v.owner_id=oid)>=1000 THEN RETURN; END IF;
 INSERT INTO ugc.email_template_versions AS v(owner_id,template_key,lang,template) VALUES(oid,'inquiry',p_lang,p_template) RETURNING v.id,v.created_at INTO vid,stamp;
 INSERT INTO ugc.email_template_active(owner_id,template_key,lang,version_id) VALUES(oid,'inquiry',p_lang,vid) ON CONFLICT(owner_id,template_key,lang) DO UPDATE SET version_id=EXCLUDED.version_id;
 RETURN QUERY SELECT vid,stamp;
END $$;
CREATE OR REPLACE FUNCTION ugc.read_inquiry_template_status(p_issuer text,p_subject text) RETURNS TABLE(lang text,version_id uuid,activated_at timestamptz) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 SELECT a.lang,v.id,v.created_at FROM ugc.email_template_active a JOIN ugc.owners o ON o.id=a.owner_id JOIN ugc.email_template_versions v ON v.id=a.version_id AND v.owner_id=a.owner_id WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND a.template_key='inquiry' $$;
CREATE OR REPLACE FUNCTION ugc.reset_inquiry_template(p_issuer text,p_subject text,p_lang text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
DECLARE oid uuid;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF oid IS NULL OR p_lang NOT IN ('en','es') THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(oid::text,483));
 UPDATE ugc.email_template_active a SET version_id=NULL WHERE a.owner_id=oid AND a.template_key='inquiry' AND a.lang=p_lang;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION ugc.claim_inquiry_ack_v2(p_issuer text,p_subject text,p_id uuid) RETURNS TABLE(recipient text,language text,template jsonb) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 UPDATE ugc.portfolio_inquiries i SET ack_template_snapshot=coalesce(i.ack_template_snapshot,CASE WHEN i.ack_attempt_at IS NOT NULL THEN '{}'::jsonb ELSE coalesce((SELECT v.template FROM ugc.email_template_active a JOIN ugc.email_template_versions v ON v.id=a.version_id AND v.owner_id=a.owner_id WHERE a.owner_id=i.owner_id AND a.template_key='inquiry' AND a.lang=i.lang),'{}'::jsonb) END),ack_state='sending',ack_attempt_at=now()
 WHERE i.id=p_id AND EXISTS(SELECT 1 FROM ugc.owners o WHERE o.id=i.owner_id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject)
 AND i.created_at>now()-interval '23 hours' AND (i.ack_state='pending' OR (i.ack_state IN ('sending','failed') AND i.ack_attempt_at<now()-interval '5 minutes'))
 RETURNING i.email,i.lang,i.ack_template_snapshot $$;
REVOKE ALL ON FUNCTION ugc.activate_inquiry_template(text,text,text,jsonb),ugc.read_inquiry_template_status(text,text),ugc.reset_inquiry_template(text,text,text),ugc.claim_inquiry_ack_v2(text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.activate_inquiry_template(text,text,text,jsonb),ugc.read_inquiry_template_status(text,text),ugc.reset_inquiry_template(text,text,text),ugc.claim_inquiry_ack_v2(text,text,uuid) TO ugc_worker;
