
CREATE OR REPLACE FUNCTION increment_video_likes(vid uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE community_videos SET likes_count = likes_count + 1 WHERE id = vid;
$$;

CREATE OR REPLACE FUNCTION decrement_video_likes(vid uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE community_videos SET likes_count = GREATEST(0, likes_count - 1) WHERE id = vid;
$$;

CREATE OR REPLACE FUNCTION increment_video_views(vid uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE community_videos SET views_count = views_count + 1 WHERE id = vid;
$$;
