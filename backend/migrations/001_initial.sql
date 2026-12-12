-- Apply only to the dedicated Tech UGC Studio database.
-- No provider credentials or media bytes are stored here.
BEGIN;
CREATE SCHEMA IF NOT EXISTS ugc;
REVOKE ALL ON SCHEMA ugc FROM PUBLIC;
CREATE TABLE ugc.owners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_issuer text NOT NULL,
  auth_subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(auth_issuer, auth_subject)
);
CREATE TABLE ugc.workspaces (
  owner_id uuid PRIMARY KEY REFERENCES ugc.owners(id),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 200000),
  revision bigint NOT NULL DEFAULT 1 CHECK(revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ugc.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES ugc.owners(id),
  drive_file_id text NOT NULL UNIQUE,
  filename text NOT NULL CHECK(length(filename) BETWEEN 1 AND 255),
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 104857600),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','verified','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id,id)
);
CREATE TABLE ugc.publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES ugc.owners(id),
  kind text NOT NULL CHECK(kind IN ('portfolio','media-kit')),
  slug text NOT NULL CHECK(slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
  published_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE(owner_id,id)
);
CREATE UNIQUE INDEX publication_active_slug ON ugc.publications(kind,slug) WHERE revoked_at IS NULL;
CREATE TABLE ugc.publication_media (
  owner_id uuid NOT NULL,
  publication_id uuid NOT NULL,
  media_id uuid NOT NULL,
  public_asset_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  PRIMARY KEY(publication_id,media_id),
  FOREIGN KEY(owner_id,publication_id) REFERENCES ugc.publications(owner_id,id),
  FOREIGN KEY(owner_id,media_id) REFERENCES ugc.media(owner_id,id)
);
CREATE INDEX media_owner ON ugc.media(owner_id,created_at DESC);
CREATE INDEX publication_owner ON ugc.publications(owner_id,published_at DESC);
-- Fail closed until runtime roles and policies are installed in a later migration.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['owners','workspaces','media','publications','publication_media'] LOOP
    EXECUTE format('ALTER TABLE ugc.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('ALTER TABLE ugc.%I FORCE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON TABLE ugc.%I FROM PUBLIC',t);
  END LOOP;
END $$;
COMMIT;
