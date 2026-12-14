BEGIN;
ALTER TABLE ugc.portfolio_publications DROP CONSTRAINT portfolio_publications_category_check, ADD CONSTRAINT portfolio_publications_category_check CHECK (category IN ('Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness','Beauty & Skincare','Fashion & Accessories','Lifestyle & Wellness','Tech & Digital Products','Food & Beverage','Product Photography','Meet Dailin','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media'));
CREATE OR REPLACE FUNCTION ugc.publish_portfolio_media(p_issuer text,p_subject text,p_media uuid,p_title text,p_category text,p_kind text)
RETURNS TABLE(media_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 INSERT INTO ugc.portfolio_publications AS pub(media_id,owner_id,title,category,kind)
 SELECT m.id,m.owner_id,btrim(p_title),p_category,p_kind FROM ugc.media m JOIN ugc.owners o ON o.id=m.owner_id
 WHERE o.auth_issuer=p_issuer AND o.auth_subject=p_subject AND m.id=p_media AND m.state='verified'
 AND length(btrim(p_title)) BETWEEN 1 AND 120
 AND p_category IN ('Tech & Apps','Beauty & Haircare','Fragrance','Lifestyle','AI & Creative','Wellness','Beauty & Skincare','Fashion & Accessories','Lifestyle & Wellness','Tech & Digital Products','Food & Beverage','Product Photography','Meet Dailin','AI Campaigns','Cinematic Product Videos','Creative Advertising','Product Animations','Concept Photography','Visual Storytelling','Mixed Media')
 AND (p_category<>'Meet Dailin' OR p_kind='video')
 AND ((p_kind='video' AND m.mime_type IN ('video/mp4','video/webm','video/quicktime')) OR (p_kind IN ('photo','ai') AND m.mime_type IN ('image/jpeg','image/png','image/webp')))
 ON CONFLICT ON CONSTRAINT portfolio_publications_pkey DO UPDATE SET title=excluded.title,category=excluded.category,kind=excluded.kind,published_at=now()
 WHERE pub.owner_id=excluded.owner_id RETURNING pub.media_id
$$;

COMMIT;
