
-- 用户角色枚举
CREATE TYPE public.user_role AS ENUM ('user', 'admin');

-- profiles 表
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  email TEXT,
  openid TEXT,
  role public.user_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 新用户自动同步 trigger
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, username, openid, role)
  VALUES (
    NEW.id,
    NEW.email,
    (NEW.raw_user_meta_data->>'username')::text,
    (NEW.raw_user_meta_data->>'openid')::text,
    'user'::public.user_role
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- 展区表
CREATE TABLE public.zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  floor INTEGER,
  color TEXT DEFAULT '#2DD4BF',
  icon TEXT DEFAULT 'leaf',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 展品表
CREATE TABLE public.exhibits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID REFERENCES public.zones(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  subtitle TEXT,
  description TEXT,
  detail_text TEXT,
  image_url TEXT,
  sign_video_url TEXT,
  keywords TEXT[] DEFAULT '{}',
  qr_code TEXT UNIQUE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 参观记录表
CREATE TABLE public.visit_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  exhibit_id UUID REFERENCES public.exhibits(id) ON DELETE CASCADE,
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_seconds INTEGER DEFAULT 0,
  is_favorited BOOLEAN DEFAULT FALSE
);

-- 字幕历史表
CREATE TABLE public.subtitle_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  exhibit_id UUID REFERENCES public.exhibits(id) ON DELETE SET NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exhibits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subtitle_history ENABLE ROW LEVEL SECURITY;

-- Helper function
CREATE OR REPLACE FUNCTION get_user_role(uid uuid)
RETURNS public.user_role
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ SELECT role FROM profiles WHERE id = uid; $$;

-- profiles 策略
CREATE POLICY "admins_all_profiles" ON profiles FOR ALL TO authenticated
  USING (get_user_role(auth.uid()) = 'admin'::user_role);
CREATE POLICY "users_view_own_profile" ON profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);
CREATE POLICY "users_update_own_profile" ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (role IS NOT DISTINCT FROM get_user_role(auth.uid()));

-- zones 公开只读
CREATE POLICY "public_read_zones" ON zones FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin_all_zones" ON zones FOR ALL TO authenticated
  USING (get_user_role(auth.uid()) = 'admin'::user_role);

-- exhibits 公开只读
CREATE POLICY "public_read_exhibits" ON exhibits FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin_all_exhibits" ON exhibits FOR ALL TO authenticated
  USING (get_user_role(auth.uid()) = 'admin'::user_role);

-- visit_records 用户自己的记录
CREATE POLICY "users_own_visit_records" ON visit_records FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- subtitle_history 用户自己的历史
CREATE POLICY "users_own_subtitle_history" ON subtitle_history FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 初始展区数据
INSERT INTO public.zones (id, name, description, floor, color, icon, sort_order) VALUES
  (gen_random_uuid(), '古生物厅', '探索地球46亿年的生命历程，感受恐龙与古生物的震撼世界', 1, '#10B981', 'dinosaur-outline', 1),
  (gen_random_uuid(), '生命演化厅', '从单细胞到人类，见证生命40亿年的演化奇迹', 2, '#3B82F6', 'dna', 2),
  (gen_random_uuid(), '地球家园厅', '了解地球的地质变迁、气候变化与生态系统', 3, '#8B5CF6', 'earth', 3),
  (gen_random_uuid(), '生态万象厅', '探秘全球多样生态系统与野生动植物', 4, '#F59E0B', 'leaf', 4),
  (gen_random_uuid(), '人与自然厅', '反思人类与自然的关系，展望可持续未来', 5, '#EF4444', 'account-group', 5);

-- 初始展品数据（各厅2个代表展品）
INSERT INTO public.exhibits (zone_id, name, subtitle, description, detail_text, image_url, sign_video_url, keywords, qr_code, sort_order)
SELECT z.id, e.name, e.subtitle, e.description, e.detail_text, e.image_url, e.sign_video_url, e.keywords, e.qr_code, e.sort_order
FROM public.zones z
JOIN (VALUES
  ('古生物厅', '马门溪龙', '亚洲最长的恐龙', '马门溪龙是迄今发现的亚洲最大的蜥脚类恐龙，体长可达35米，生活在距今约1.6亿年前的侏罗纪晚期。', '马门溪龙（Mamenchisaurus）是中国特有的蜥脚类恐龙，因其超长的颈部而闻名于世，颈部长度约占体长的一半。它们以植物为食，生活在湖泊边缘和河流沿岸的茂密丛林中。1952年在四川宜宾马鸣溪渡口发现，是中国恐龙研究史上的重要里程碑。', 'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?w=800', '', ARRAY['马门溪龙', '恐龙', '侏罗纪', '蜥脚类', '亚洲'], 'EXHIBIT-001', 1),
  ('古生物厅', '鱼龙化石', '海洋霸主的远古印记', '鱼龙是一类高度适应海洋生活的爬行动物，外形酷似现代海豚，在中生代海洋中称霸约1.6亿年。', '鱼龙（Ichthyosaur）虽然外形似鱼，但实为爬行动物。它们的前肢演化为鳍状肢，拥有流线型的身体，能够高速游泳。出土的鱼龙化石显示，部分种类体内保留有幼崽，表明鱼龙是胎生动物。本展品出土于贵州关岭，距今约2.3亿年。', 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800', '', ARRAY['鱼龙', '化石', '中生代', '海洋爬行动物'], 'EXHIBIT-002', 2),
  ('生命演化厅', '始祖鸟标本', '飞翔梦想的起点', '始祖鸟是目前已知最早的鸟类之一，它同时具备恐龙与鸟类的特征，是演化论的重要证据。', '始祖鸟（Archaeopteryx）生活在距今约1.5亿年前的晚侏罗世，其化石首次发现于德国。它具有羽毛和翅膀，但同时保留了恐龙特征：牙齿、爪子和长骨尾。始祖鸟是连接恐龙与现代鸟类的关键"缺失环节"，为演化论提供了重要实物证据。', 'https://images.unsplash.com/photo-1470093560244-e137c8428135?w=800', '', ARRAY['始祖鸟', '鸟类演化', '化石', '侏罗纪', '演化论'], 'EXHIBIT-003', 1),
  ('生命演化厅', '北京猿人头盖骨', '人类进化的关键一环', '北京猿人头盖骨是迄今发现的最重要的古人类化石之一，揭示了人类从猿到人的演化历程。', '北京猿人（Homo erectus pekinensis）生活于距今约50万年前，1929年在北京周口店发现。其脑容量介于猿与现代人之间（约1000ml），已能使用工具和火，是人类演化史上的重要阶段。本展品为精制复原模型，原件在二战期间遗失，至今成谜。', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800', '', ARRAY['北京猿人', '古人类', '化石', '人类演化', '旧石器时代'], 'EXHIBIT-004', 2),
  ('地球家园厅', '喜马拉雅造山运动模型', '地球板块碰撞的壮观史诗', '通过精密地质模型，展示印度板块与欧亚板块碰撞形成喜马拉雅山脉的全过程，历时约5000万年。', '喜马拉雅山脉的形成是地球历史上规模最大的板块碰撞事件之一。约5000万年前，印度次大陆以每年约15厘米的速度向北漂移，与欧亚大陆相撞，使原本的特提斯海洋底部岩石被抬升，逐步形成世界最高山脉。这一过程深刻影响了东亚气候和生物多样性。', 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800', '', ARRAY['喜马拉雅', '板块运动', '造山运动', '地质'], 'EXHIBIT-005', 1),
  ('地球家园厅', '陨石展品', '来自太空的信使', '陨石是太阳系早期历史的直接见证者，通过分析陨石成分，科学家能够了解太阳系的诞生与演化。', '本展区展示来自世界各地的珍贵陨石标本，包括铁陨石、石陨石和石铁陨石三大类。其中最古老的标本距今约46亿年，与太阳系同龄。陨石不仅携带着太阳系早期的化学信息，还可能是地球水分和有机物的来源之一。', 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800', '', ARRAY['陨石', '太阳系', '地质', '宇宙'], 'EXHIBIT-006', 2),
  ('生态万象厅', '非洲稀树草原生态箱', '生命竞逐的广袤舞台', '1:1复原的非洲稀树草原生态场景，展示狮、象、斑马等标志性动物的自然栖息状态与食物链关系。', '非洲稀树草原（Savanna）是地球上物种最丰富的陆地生态系统之一，覆盖非洲大陆约40%的面积。本展项通过标本复原与多媒体互动，呈现大迁徙、捕食与被捕食、共生关系等生态故事，让观众深入理解生物多样性的意义。', 'https://images.unsplash.com/photo-1516426122078-c23e76319801?w=800', '', ARRAY['非洲', '生态系统', '狮子', '大象', '生物多样性'], 'EXHIBIT-007', 1),
  ('生态万象厅', '深海生物展区', '黑暗深渊的奇异生命', '探索光线无法到达的深海世界，揭秘发光水母、巨型鱿鱼等神秘深海生物的生存奥秘。', '深海（>200米）覆盖地球70%以上的面积，却是人类了解最少的生态系统。在高压、低温、无光的极端环境中，深海生物演化出独特的生存策略：生物发光、巨型化、超低代谢率等。本展区展示深海热液喷口、深渊带等典型生境，以及深海鮟鱇鱼、管虫、雪人蟹等珍稀物种标本。', 'https://images.unsplash.com/photo-1518020382113-a7e8fc38eac9?w=800', '', ARRAY['深海', '生物发光', '水母', '极端环境', '海洋生物'], 'EXHIBIT-008', 2),
  ('人与自然厅', '气候变化数据墙', '地球发烧的警示', '实时数据可视化墙，展示过去200年全球气温、CO2浓度、海平面等关键气候指标的变化趋势。', '自工业革命以来，大气中CO2浓度已从280ppm上升至超过420ppm，全球平均气温升高约1.2°C。本展项通过大型互动数据墙，将枯燥的数字转化为直观的视觉冲击：消融的冰川、上升的海平面、极端天气事件频率增加……呼吁每位观众正视气候危机，从自身行动开始改变。', 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800', '', ARRAY['气候变化', '全球变暖', 'CO2', '碳排放', '可持续发展'], 'EXHIBIT-009', 1),
  ('人与自然厅', '生物多样性危机展台', '第六次大灭绝警示', '展示当前全球生物多样性危机的规模与原因，以及保护行动的紧迫性与可能性。', '地球正在经历第六次大规模物种灭绝，速度比自然灭绝速率快1000倍。主要驱动因素包括：栖息地破坏、气候变化、过度捕猎、外来物种入侵和污染。本展台展示濒危物种名录、保护区分布、以及成功的保育案例，传递"危机中仍有希望"的核心信息。', 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?w=800', '', ARRAY['生物多样性', '物种灭绝', '濒危物种', '保护', '生态危机'], 'EXHIBIT-010', 2)
) AS e(zone_name, name, subtitle, description, detail_text, image_url, sign_video_url, keywords, qr_code, sort_order)
ON z.name = e.zone_name;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.visit_records;
