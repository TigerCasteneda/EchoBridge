
-- 社区手语投稿表
CREATE TABLE IF NOT EXISTS community_videos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exhibit_id  uuid NOT NULL REFERENCES exhibits(id) ON DELETE CASCADE,
  title       text NOT NULL,
  description text,
  video_url   text NOT NULL,
  cover_url   text,
  duration_seconds integer DEFAULT 0,
  likes_count integer NOT NULL DEFAULT 0,
  views_count integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- 点赞记录表（防止重复点赞）
CREATE TABLE IF NOT EXISTS community_video_likes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_id   uuid NOT NULL REFERENCES community_videos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, video_id)
);

-- AI参观回忆生成记录
CREATE TABLE IF NOT EXISTS visit_memories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content     text NOT NULL,
  exhibit_ids uuid[] NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- 数字人用户偏好
CREATE TABLE IF NOT EXISTS avatar_preferences (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  avatar_id  text NOT NULL DEFAULT 'xiao_ming',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE community_videos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_video_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_memories        ENABLE ROW LEVEL SECURITY;
ALTER TABLE avatar_preferences    ENABLE ROW LEVEL SECURITY;

-- community_videos policies
CREATE POLICY "公开读已审核视频" ON community_videos
  FOR SELECT USING (status = 'approved');

CREATE POLICY "用户可读自己的投稿" ON community_videos
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可投稿" ON community_videos
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可更新自己的待审核投稿" ON community_videos
  FOR UPDATE USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "管理员可审核" ON community_videos
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "管理员可读全部" ON community_videos
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- community_video_likes policies
CREATE POLICY "已登录用户可点赞" ON community_video_likes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可读自己的点赞" ON community_video_likes
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可取消点赞" ON community_video_likes
  FOR DELETE USING (auth.uid() = user_id);

-- visit_memories policies
CREATE POLICY "用户可读自己的回忆" ON visit_memories
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可创建回忆" ON visit_memories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可删除自己的回忆" ON visit_memories
  FOR DELETE USING (auth.uid() = user_id);

-- avatar_preferences policies
CREATE POLICY "用户可读自己的偏好" ON avatar_preferences
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "用户可设置偏好" ON avatar_preferences
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "用户可更新偏好" ON avatar_preferences
  FOR UPDATE USING (auth.uid() = user_id);

-- 开启 Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE community_videos;
ALTER PUBLICATION supabase_realtime ADD TABLE community_video_likes;

-- Storage bucket for community videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('community-videos', 'community-videos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "公开读社区视频" ON storage.objects
  FOR SELECT USING (bucket_id = 'community-videos');

CREATE POLICY "已登录用户上传社区视频" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'community-videos' AND auth.uid() IS NOT NULL
  );

CREATE POLICY "用户可删除自己的社区视频" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'community-videos' AND auth.uid()::text = (storage.foldername(name))[1]
  );
