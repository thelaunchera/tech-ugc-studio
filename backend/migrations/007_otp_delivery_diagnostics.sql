-- Restricted delivery diagnostics: no recipient, OTP, token, or provider response body is stored.
BEGIN;
ALTER TABLE ugc.owners ADD COLUMN otp_delivery_at timestamptz, ADD COLUMN otp_delivery_state text CHECK (otp_delivery_state IN ('requested','accepted','http_error','invalid_response','network_error','config_error')), ADD COLUMN otp_delivery_http smallint CHECK (otp_delivery_http BETWEEN 100 AND 599);
GRANT UPDATE(otp_delivery_at,otp_delivery_state,otp_delivery_http) ON ugc.owners TO ugc_workspace_executor;
CREATE FUNCTION ugc.record_otp_delivery(p_issuer text,p_subject text,p_state text,p_http integer) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE ugc.owners SET otp_delivery_at=now(),otp_delivery_state=p_state,otp_delivery_http=p_http::smallint WHERE auth_issuer=p_issuer AND auth_subject=p_subject AND login_digest IS NOT NULL $$;
GRANT CREATE ON SCHEMA ugc TO ugc_workspace_executor;
ALTER FUNCTION ugc.record_otp_delivery(text,text,text,integer) OWNER TO ugc_workspace_executor;
REVOKE CREATE ON SCHEMA ugc FROM ugc_workspace_executor;
REVOKE ALL ON FUNCTION ugc.record_otp_delivery(text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ugc.record_otp_delivery(text,text,text,integer) TO ugc_workspace_api;
COMMIT;
