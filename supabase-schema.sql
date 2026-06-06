-- 슈퍼 코인 러너 - Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에서 실행하세요

-- profiles 테이블
CREATE TABLE IF NOT EXISTS profiles (
  nickname       TEXT PRIMARY KEY,
  coins          INTEGER      NOT NULL DEFAULT 0,
  hi_score       INTEGER      NOT NULL DEFAULT 0,
  char_idx       INTEGER      NOT NULL DEFAULT 0,
  owned_items    TEXT[]       NOT NULL DEFAULT ARRAY['tshirt','jeans','nohat','hair_d','shoes_n','shield_n','coin_n'],
  equipped_items JSONB        NOT NULL DEFAULT '{"top":"tshirt","bottom":"jeans","hat":"nohat","hair":"hair_d","shoes":"shoes_n","shield":"shield_n","coinboost":"coin_n"}',
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- updated_at 자동 갱신 트리거
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Row Level Security 활성화
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 누구나 닉네임으로 자신의 데이터 읽기/쓰기 허용 (anon key 사용)
-- 실제 서비스라면 인증(auth.uid)을 붙이는 게 좋습니다
CREATE POLICY "public_read_write" ON profiles
  FOR ALL
  USING (true)
  WITH CHECK (true);
