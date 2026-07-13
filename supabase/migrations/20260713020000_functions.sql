-- =====================================================================
-- Functions & Triggers（plan.md §6.3/§6.7/§7.1 + feedback1 反映）
-- definer 関数はすべて search_path 固定（M-2）。所有者は BYPASSRLS ロール（H-5）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 新規ユーザー → profiles 自動生成（§6.3 / L-2 nickname 長さ制限）
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, nickname)
  values (
    new.id,
    new.email,
    coalesce(nullif(left(new.raw_user_meta_data->>'nickname', 40), ''), '利用者')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- auth.users のメール変更を profiles.email に同期（H-4）
-- ---------------------------------------------------------------------
create or replace function public.sync_user_email()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email, updated_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.sync_user_email();

-- ---------------------------------------------------------------------
-- profiles 保護列の改ざん防止（C-2）
--   is_verified / verify_requested_at / email / id / created_at は本人UPDATE不可
-- ---------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.is_verified        is distinct from old.is_verified
     or new.verify_requested_at is distinct from old.verify_requested_at
     or new.email           is distinct from old.email
     or new.id              is distinct from old.id
     or new.created_at      is distinct from old.created_at then
    raise exception 'protected column modification not allowed';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------
-- ブロック判定（C-3: definer で両方向の user_blocks を参照）
-- ---------------------------------------------------------------------
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean
language sql stable
security definer set search_path = public
as $$
  select exists(
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;
revoke all on function public.is_blocked(uuid, uuid) from public;
-- anon(未ログイン)閲覧時も posts read 等のRLS内で評価されるため anon にも実行権限が必要
-- （auth.uid() が null のため実質常に false を返す）
grant execute on function public.is_blocked(uuid, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- タスク完了（C-4: definer。当事者かつ open のみ）
-- ---------------------------------------------------------------------
create or replace function public.complete_task(p_task_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.tasks
    set status = 'completed',
        completed_by = auth.uid(),
        completed_at = now()
  where id = p_task_id
    and status = 'open'
    and (poster_id = auth.uid() or applicant_id = auth.uid());
  if not found then
    raise exception 'not allowed or already completed';
  end if;
end;
$$;
revoke all on function public.complete_task(uuid) from public;
grant execute on function public.complete_task(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- タスク取消（C-4: cancel_task）
-- ---------------------------------------------------------------------
create or replace function public.cancel_task(p_task_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.tasks
    set status = 'cancelled'
  where id = p_task_id
    and status = 'open'
    and (poster_id = auth.uid() or applicant_id = auth.uid());
  if not found then
    raise exception 'not allowed or already closed';
  end if;
end;
$$;
revoke all on function public.cancel_task(uuid) from public;
grant execute on function public.cancel_task(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 公開プロフィール取得ヘルパー（任意利用。ビューでも可）
-- ---------------------------------------------------------------------
create or replace function public.get_public_profile(p_id uuid)
returns table (id uuid, nickname text, bio text, avatar_url text, is_verified boolean, created_at timestamptz)
language sql stable
security definer set search_path = public
as $$
  select id, nickname, bio, avatar_url, is_verified, created_at
  from public.profiles
  where id = p_id and is_deleted = false;
$$;
revoke all on function public.get_public_profile(uuid) from public;
grant execute on function public.get_public_profile(uuid) to anon, authenticated;
