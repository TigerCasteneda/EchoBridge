
-- exhibits 图片 bucket（公开读）
INSERT INTO storage.buckets (id, name, public)
VALUES ('exhibits', 'exhibits', true)
ON CONFLICT (id) DO NOTHING;

-- exhibit-videos 视频 bucket（公开读）
INSERT INTO storage.buckets (id, name, public)
VALUES ('exhibit-videos', 'exhibit-videos', true)
ON CONFLICT (id) DO NOTHING;

-- exhibits bucket: 公开读策略
CREATE POLICY "exhibits_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'exhibits');

-- exhibits bucket: 认证用户上传（Edge Function 用 service_role 绕过此限制）
CREATE POLICY "exhibits_auth_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'exhibits' AND auth.role() = 'authenticated');

-- exhibit-videos bucket: 公开读策略
CREATE POLICY "exhibit_videos_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'exhibit-videos');

-- exhibit-videos bucket: 认证用户上传
CREATE POLICY "exhibit_videos_auth_upload" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'exhibit-videos' AND auth.role() = 'authenticated');
