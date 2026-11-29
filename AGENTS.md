# AGENTS.md

## Supabase 테이블 생성 및 액세스 규칙

앞으로 Supabase(PostgreSQL)에서 새 테이블을 생성하거나 테이블 액세스 SQL을 작성할 때는 아래 규칙을 항상 적용합니다.

### 1. PostgREST 역할(Role)에 대한 명시적 `GRANT` 포함
- `anon`과 `authenticated` 역할이 PostgREST API를 통해 테이블에 접근할 수 있도록 명시적인 `GRANT` SQL 문(`SELECT`, `INSERT`, `UPDATE`, `DELETE`)을 반드시 포함합니다.
- 시퀀스(예: `serial` / `identity`)를 사용하는 테이블인 경우 관련 시퀀스 권한(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;`)도 함께 부여합니다.

```sql
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.<table_name> TO anon, authenticated;
```

### 2. RLS(Row Level Security) 활성화 및 `authenticated` 전용 Policy 작성
- 생성하는 모든 테이블에 반드시 RLS를 활성화합니다.
- 실제 읽기/쓰기 권한은 인증된 사용자(`authenticated`)만 허용하도록 `SELECT`, `INSERT`, `UPDATE`, `DELETE` Policy를 명시적으로 함께 작성합니다. (사용자별 소유권 컬럼 `user_id`가 있는 테이블은 `auth.uid() = user_id` 조건을 함께 적용합니다.)

```sql
ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_select_<table_name>"
  ON public.<table_name>
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "authenticated_insert_<table_name>"
  ON public.<table_name>
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "authenticated_update_<table_name>"
  ON public.<table_name>
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "authenticated_delete_<table_name>"
  ON public.<table_name>
  FOR DELETE
  TO authenticated
  USING (auth.uid() IS NOT NULL);
```
