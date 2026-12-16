-- Rollback-only production-compatible regression. Does not retain synthetic media.
DO $qa$
DECLARE before_bytes bigint; before_count bigint; before_public bigint; after_bytes bigint; owner_row record; sample text; inserted uuid; duplicate uuid;
BEGIN
 SELECT count(*),coalesce(sum(octet_length(payload)),0) INTO before_count,before_bytes FROM ugc.native_media;
 SELECT count(*) INTO before_public FROM ugc.portfolio_publications;
 SELECT auth_issuer,auth_subject INTO STRICT owner_row FROM ugc.owners;
 IF before_bytes+2097152<=67108864 THEN RAISE EXCEPTION 'Fixture must cross old cap'; END IF;
 BEGIN
  sample:=encode(substring(convert_to(repeat(gen_random_uuid()::text,60000),'UTF8') from 1 for 2097152),'base64');
  SELECT media_id INTO inserted FROM ugc.save_native_media(owner_row.auth_issuer,owner_row.auth_subject,'capacity-rollback-qa.png','image/png',sample);
  IF inserted IS NULL THEN RAISE EXCEPTION 'Upload above old cap rejected'; END IF;
  SELECT media_id INTO duplicate FROM ugc.save_native_media(owner_row.auth_issuer,owner_row.auth_subject,'capacity-rollback-qa-duplicate.png','image/png',sample);
  IF duplicate IS DISTINCT FROM inserted THEN RAISE EXCEPTION 'Dedup regression'; END IF;
  IF EXISTS(SELECT 1 FROM ugc.save_native_media(owner_row.auth_issuer,'capacity-qa-unknown-owner-'||gen_random_uuid()::text,'capacity-rollback-qa.png','image/png',sample)) THEN RAISE EXCEPTION 'Unknown owner accepted'; END IF;
  SELECT coalesce(sum(octet_length(payload)),0) INTO after_bytes FROM ugc.native_media;
  IF after_bytes<>before_bytes+2097152 THEN RAISE EXCEPTION 'Unexpected storage delta'; END IF;
  RAISE EXCEPTION USING ERRCODE='P1234',MESSAGE='intentional test rollback';
 EXCEPTION WHEN SQLSTATE 'P1234' THEN NULL;
 END;
 IF (SELECT count(*) FROM ugc.native_media)<>before_count OR (SELECT coalesce(sum(octet_length(payload)),0) FROM ugc.native_media)<>before_bytes OR (SELECT count(*) FROM ugc.portfolio_publications)<>before_public THEN RAISE EXCEPTION 'QA leaked data'; END IF;
 RAISE NOTICE 'PASS: old cap crossed, dedup and owner authorization preserved, exact rollback';
END $qa$;
