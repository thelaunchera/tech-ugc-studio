CREATE TABLE IF NOT EXISTS ugc.portfolio_inquiries (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES ugc.owners(id), brand text NOT NULL CHECK(length(brand) BETWEEN 1 AND 120), email text NOT NULL CHECK(length(email) BETWEEN 3 AND 180), details text NOT NULL CHECK(length(details) BETWEEN 1 AND 2500), lang text NOT NULL CHECK(lang IN ('en','es')), ip_digest text NOT NULL CHECK(length(ip_digest)=64), fingerprint text NOT NULL CHECK(length(fingerprint)=64), created_at timestamptz NOT NULL DEFAULT now(), ack_state text NOT NULL DEFAULT 'pending' CHECK(ack_state IN ('pending','sending','accepted','failed')), ack_attempt_at timestamptz, resend_id text, UNIQUE(owner_id,id)
);

CREATE INDEX IF NOT EXISTS portfolio_inquiries_owner_date ON ugc.portfolio_inquiries(owner_id,created_at DESC);

REVOKE ALL ON ugc.portfolio_inquiries FROM PUBLIC,ugc_worker;

CREATE OR REPLACE FUNCTION ugc.register_portfolio_inquiry(p_issuer text,p_subject text,p_id uuid,p_brand text,p_email text,p_details text,p_lang text,p_ip text,p_fp text) RETURNS TABLE(inquiry_id uuid,state text) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
DECLARE oid uuid; found_id uuid;
BEGIN
 SELECT o.id INTO oid FROM ugc.owners o WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject;
 IF oid IS NULL THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(oid::text, 481));
 SELECT i.id INTO found_id FROM ugc.portfolio_inquiries i WHERE i.owner_id=oid AND (i.id=p_id OR (i.fingerprint=p_fp AND i.created_at>now()-interval '24 hours')) LIMIT 1;
 IF found_id IS NOT NULL THEN RETURN QUERY SELECT found_id,'duplicate'::text; RETURN; END IF;
 IF (SELECT count(*) FROM ugc.portfolio_inquiries i WHERE i.owner_id=oid AND i.created_at>now()-interval '24 hours')>=20
 OR (SELECT count(*) FROM ugc.portfolio_inquiries i WHERE i.owner_id=oid AND i.ip_digest=p_ip AND i.created_at>now()-interval '24 hours')>=5
 OR (SELECT count(*) FROM ugc.portfolio_inquiries i WHERE i.owner_id=oid AND i.email=p_email AND i.created_at>now()-interval '24 hours')>=2
 THEN RETURN QUERY SELECT NULL::uuid,'limited'::text; RETURN; END IF;
 INSERT INTO ugc.portfolio_inquiries(id,owner_id,brand,email,details,lang,ip_digest,fingerprint) VALUES(p_id,oid,p_brand,p_email,p_details,p_lang,p_ip,p_fp);
 RETURN QUERY SELECT p_id,'created'::text;
END $$;

CREATE OR REPLACE FUNCTION ugc.claim_inquiry_ack(p_issuer text,p_subject text,p_id uuid) RETURNS TABLE(recipient text,language text) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 UPDATE ugc.portfolio_inquiries i SET ack_state='sending',ack_attempt_at=now()
 WHERE i.id=p_id AND EXISTS(SELECT 1 FROM ugc.owners o WHERE o.id=i.owner_id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject)
 AND i.created_at>now()-interval '23 hours' AND (i.ack_state='pending' OR (i.ack_state IN ('sending','failed') AND i.ack_attempt_at<now()-interval '5 minutes'))
 RETURNING i.email,i.lang $$;

CREATE OR REPLACE FUNCTION ugc.finish_inquiry_ack(p_issuer text,p_subject text,p_id uuid,p_ok boolean,p_resend text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 UPDATE ugc.portfolio_inquiries i SET ack_state=CASE WHEN p_ok THEN 'accepted' ELSE 'failed' END,resend_id=CASE WHEN p_ok THEN p_resend ELSE NULL END
 WHERE i.id=p_id AND i.ack_state='sending' AND EXISTS(SELECT 1 FROM ugc.owners o WHERE o.id=i.owner_id AND o.auth_issuer=p_issuer AND o.auth_subject=p_subject) $$;

CREATE OR REPLACE FUNCTION ugc.list_portfolio_inquiries(p_issuer text,p_subject text,p_offset integer) RETURNS TABLE(id uuid,brand text,email text,details text,lang text,created_at timestamptz,ack_state text) LANGUAGE sql SECURITY DEFINER SET search_path TO 'pg_catalog' AS $$
 SELECT i.id,i.brand,i.email,i.details,i.lang,i.created_at,i.ack_state FROM ugc.portfolio_inquiries i JOIN ugc.owners o ON o.id=i.owner_id WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject ORDER BY i.created_at DESC,i.id LIMIT 50 OFFSET greatest(0,least(p_offset,10000)) $$;

REVOKE ALL ON FUNCTION ugc.register_portfolio_inquiry(text,text,uuid,text,text,text,text,text,text),ugc.claim_inquiry_ack(text,text,uuid),ugc.finish_inquiry_ack(text,text,uuid,boolean,text),ugc.list_portfolio_inquiries(text,text,integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION ugc.register_portfolio_inquiry(text,text,uuid,text,text,text,text,text,text),ugc.claim_inquiry_ack(text,text,uuid),ugc.finish_inquiry_ack(text,text,uuid,boolean,text),ugc.list_portfolio_inquiries(text,text,integer) TO ugc_worker;
