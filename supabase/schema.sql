-- Chạy file SQL này trong Supabase SQL Editor để khởi tạo database

-- 1. Bảng profiles lưu thông tin Discord của người chơi
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  discord_id text,
  username text not null,
  display_name text,
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Cho phép mọi người xem thông tin Discord cơ bản"
  on public.profiles for select
  using (true);

create policy "Người dùng tự tạo profile của mình"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Người dùng tự cập nhật profile của mình"
  on public.profiles for update
  using (auth.uid() = id);

-- Tự động tạo/cập nhật profile khi đăng nhập Discord OAuth2
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  meta jsonb := new.raw_user_meta_data;
  d_id text;
  d_user text;
  d_name text;
  d_avatar text;
begin
  d_id := coalesce(meta->>'provider_id', meta->>'sub', '');
  d_user := coalesce(
    meta->'custom_claims'->>'global_name',
    meta->>'user_name',
    meta->>'preferred_username',
    meta->>'name',
    'Player'
  );
  d_name := coalesce(meta->>'full_name', meta->>'name', d_user);
  d_avatar := meta->>'avatar_url';

  insert into public.profiles (id, discord_id, username, display_name, avatar_url, updated_at)
  values (new.id, d_id, coalesce(meta->>'user_name', meta->>'preferred_username', d_user), d_name, d_avatar, now())
  on conflict (id) do update set
    discord_id = excluded.discord_id,
    username = excluded.username,
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Bảng characters: mỗi tài khoản Discord có thể tạo nhiều nhân vật
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.characters enable row level security;

create policy "Mọi người có thể xem danh sách nhân vật"
  on public.characters for select
  using (true);

create policy "Người dùng tự thêm nhân vật của mình"
  on public.characters for insert
  with check (auth.uid() = user_id);

create policy "Người dùng tự sửa nhân vật của mình"
  on public.characters for update
  using (auth.uid() = user_id);

create policy "Người dùng tự xóa nhân vật của mình"
  on public.characters for delete
  using (auth.uid() = user_id);

-- 3. Bảng user_inventory lưu số lượng mảnh ghép theo từng nhân vật (character_id)
-- quantity = 0: Chưa có (Thiếu)
-- quantity = 1: Đã có (Đủ dùng)
-- quantity >= 2: Đang dư (quantity - 1 mảnh có thể chia sẻ)
create table if not exists public.user_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  piece_id text not null,
  quantity integer not null default 0 check (quantity >= 0 and quantity <= 99),
  updated_at timestamptz not null default now(),
  primary key (character_id, piece_id)
);

alter table public.user_inventory enable row level security;

create policy "Mọi người có thể xem kho mảnh để ghép kèo"
  on public.user_inventory for select
  using (true);

create policy "Người dùng tự thêm/sửa kho của mình"
  on public.user_inventory for insert
  with check (auth.uid() = user_id);

create policy "Người dùng tự cập nhật kho của mình"
  on public.user_inventory for update
  using (auth.uid() = user_id);

create policy "Người dùng tự xóa kho của mình"
  on public.user_inventory for delete
  using (auth.uid() = user_id);

-- 4. Bảng quick_links cho tính năng Phát Link Nhanh (1 người nhận là hết hiệu lực)
create table if not exists public.quick_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  piece_id text not null,
  share_url text not null,
  note text,
  status text not null default 'available' check (status in ('available', 'claimed', 'expired')),
  claimed_by uuid references public.profiles(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.quick_links enable row level security;

create policy "Chủ link hoặc người nhận xem được chi tiết link"
  on public.quick_links for select
  using (auth.uid() = owner_id or auth.uid() = claimed_by);

create policy "Người dùng đăng link mới"
  on public.quick_links for insert
  with check (auth.uid() = owner_id);

create policy "Chủ link có thể cập nhật trạng thái link của mình"
  on public.quick_links for update
  using (auth.uid() = owner_id);

create policy "Chủ link có thể xóa link của mình"
  on public.quick_links for delete
  using (auth.uid() = owner_id);

create or replace view public.quick_links_public as
select
  q.id,
  q.owner_id,
  q.piece_id,
  q.note,
  q.status,
  q.claimed_by,
  q.claimed_at,
  q.created_at
from public.quick_links q;

create or replace function public.claim_quick_link(target_link_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_link public.quick_links%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'Bạn cần đăng nhập Discord để nhận link.');
  end if;

  update public.quick_links
  set
    status = 'claimed',
    claimed_by = v_user_id,
    claimed_at = now()
  where id = target_link_id
    and status = 'available'
    and owner_id <> v_user_id
  returning * into v_link;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Link đã có người nhận trước đó hoặc không khả dụng.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'share_url', v_link.share_url,
    'piece_id', v_link.piece_id
  );
end;
$$;

create or replace function public.report_expired_quick_link(target_link_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  update public.quick_links
  set status = 'expired'
  where id = target_link_id and status = 'available';
end;
$$;

-- Bật Realtime
alter publication supabase_realtime add table public.characters;
alter publication supabase_realtime add table public.quick_links;
alter publication supabase_realtime add table public.user_inventory;

-- Cấp quyền truy cập bảng & RPC cho role anon và authenticated
grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select on public.characters to anon, authenticated;
grant insert, update, delete on public.characters to authenticated;

grant select on public.user_inventory to anon, authenticated;
grant insert, update, delete on public.user_inventory to authenticated;

grant select on public.quick_links_public to anon, authenticated;
grant select, insert, update, delete on public.quick_links to authenticated;

grant execute on function public.claim_quick_link(uuid) to authenticated;
grant execute on function public.report_expired_quick_link(uuid) to authenticated;
