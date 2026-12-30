-- مخطط قاعدة بيانات Deliver-IT (PostgreSQL).
-- يُطبَّق عند كل إقلاع، لذا يجب أن يبقى آمناً للتكرار (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS companies (
  company_id       text PRIMARY KEY,
  name             text NOT NULL,
  manager_username text NOT NULL,
  plan_id          text NOT NULL DEFAULT 'month1',
  active           boolean NOT NULL DEFAULT true,
  paid             boolean NOT NULL DEFAULT false,
  from_ymd         text NOT NULL,
  to_ymd           text NOT NULL,
  account_status   text NOT NULL DEFAULT 'active',
  created_at       bigint NOT NULL,
  updated_at       bigint NOT NULL,
  halted_at        bigint,
  paid_at          bigint
);

-- قاعدة بيانات كل شركة: بيانات الشركة والحسابات (JSONB).
CREATE TABLE IF NOT EXISTS company_dbs (
  company_id text PRIMARY KEY REFERENCES companies(company_id) ON DELETE CASCADE,
  data       jsonb NOT NULL,
  updated_at bigint NOT NULL
);

-- حالة المكتب لكل شركة: الطلبات والكباتن والعملاء والدفعات... (JSONB).
CREATE TABLE IF NOT EXISTS office_states (
  company_id text PRIMARY KEY REFERENCES companies(company_id) ON DELETE CASCADE,
  data       jsonb NOT NULL,
  updated_at bigint NOT NULL
);

-- حسابات الدخول لكل شركة (المدير والمشرفون) مع كلمات المرور مجزّأة.
CREATE TABLE IF NOT EXISTS company_users (
  company_id    text NOT NULL REFERENCES companies(company_id) ON DELETE CASCADE,
  username      text NOT NULL,
  role          text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  PRIMARY KEY (company_id, username)
);

-- حسابات صاحب التطبيق.
CREATE TABLE IF NOT EXISTS owner_accounts (
  username      text PRIMARY KEY,
  password_hash text NOT NULL,
  created_at    bigint NOT NULL
);

-- جلسات الدخول (كوكي HttpOnly مربوط بهذا الجدول).
-- عمود token يخزّن SHA-256 للرمز، وليس الرمز الأصلي.
CREATE TABLE IF NOT EXISTS sessions (
  token      text PRIMARY KEY,
  kind       text NOT NULL,
  company_id text,
  username   text NOT NULL,
  role       text,
  created_at bigint NOT NULL,
  expires_at bigint NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_company_idx ON sessions(company_id);
CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);

-- سجل التدقيق: من عمل ماذا ومتى (العمليات الحساسة).
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigserial PRIMARY KEY,
  at         bigint NOT NULL,
  actor      text NOT NULL,
  company_id text,
  action     text NOT NULL,
  detail     jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS audit_log_at_idx ON audit_log(at DESC);
CREATE INDEX IF NOT EXISTS audit_log_company_idx ON audit_log(company_id);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log(action);

-- إعدادات المنصة (باقات الاشتراك: المدة والسعر والعنوان).
CREATE TABLE IF NOT EXISTS platform_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at bigint NOT NULL
);
