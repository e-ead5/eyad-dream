-- المخطط اليومي: سجل واحد مستقل لكل مستخدم.
-- شغّل هذا الملف في Supabase Dashboard > SQL Editor.

create table if not exists public.user_plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{"version":1,"days":{},"settings":{"dayStartHour":0},"timer":null}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_plans_data_is_object check (jsonb_typeof(data) = 'object')
);

alter table public.user_plans enable row level security;

-- لا يستطيع المستخدم قراءة أو إنشاء أو تعديل إلا السجل الذي يحمل معرّف حسابه.
drop policy if exists "Users can read their own plan" on public.user_plans;
create policy "Users can read their own plan"
  on public.user_plans for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own plan" on public.user_plans;
create policy "Users can create their own plan"
  on public.user_plans for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own plan" on public.user_plans;
create policy "Users can update their own plan"
  on public.user_plans for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- لا توجد سياسة حذف للمستخدم؛ حذف الحساب من Auth يحذف بياناته تلقائياً عبر cascade.
grant select, insert, update on public.user_plans to authenticated;
revoke all on public.user_plans from anon;
