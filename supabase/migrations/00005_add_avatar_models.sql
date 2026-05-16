-- 创建 3D 模型存储桶
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'models',
  'models',
  true,
  52428800,  -- 50MB
  ARRAY['model/gltf-binary', 'application/octet-stream']
)
ON CONFLICT (id) DO NOTHING;

-- 存储桶访问策略
CREATE POLICY "models_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'models');

CREATE POLICY "models_auth_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'models' AND auth.uid() IS NOT NULL
  );

CREATE POLICY "models_owner_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'models' AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 用户上传的 3D 模型记录表
CREATE TABLE IF NOT EXISTS avatar_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  file_path TEXT NOT NULL,        -- Supabase Storage 路径
  file_url TEXT NOT NULL,         -- 公开访问 URL
  file_size INTEGER,              -- 文件大小（字节）
  thumbnail_url TEXT,             -- 封面截图 URL（可选）
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE avatar_models ENABLE ROW LEVEL SECURITY;

CREATE POLICY "avatar_models_public_read" ON avatar_models
  FOR SELECT USING (is_public = true OR auth.uid() = user_id);

CREATE POLICY "avatar_models_insert" ON avatar_models
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "avatar_models_update" ON avatar_models
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "avatar_models_delete" ON avatar_models
  FOR DELETE USING (auth.uid() = user_id);

-- 启用 Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE avatar_models;