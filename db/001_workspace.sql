-- Apply only to a dedicated Tech UGC database, never to another brand.
BEGIN;
CREATE TABLE ugc_workspace (
 owner_id text PRIMARY KEY CHECK (length(owner_id) BETWEEN 1 AND 256),
 payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 2000000),
 revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ugc_workspace ENABLE ROW LEVEL SECURITY;
ALTER TABLE ugc_workspace FORCE ROW LEVEL SECURITY;
CREATE POLICY ugc_owner_scope ON ugc_workspace
 USING (owner_id = nullif(current_setting('ugc.owner_id', true), ''))
 WITH CHECK (owner_id = nullif(current_setting('ugc.owner_id', true), ''));
REVOKE ALL ON ugc_workspace FROM PUBLIC;
COMMIT;
-- Runtime must use a separate non-owner, non-superuser, non-BYPASSRLS role.
-- Set ugc.owner_id transaction-locally only from verified server identity.
-- UPDATE ... WHERE owner_id = $1 AND revision = $2; increment revision atomically.
-- Return HTTP 409 on stale revision. Never silently overwrite another device.
