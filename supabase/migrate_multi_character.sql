-- Chạy file này trong Supabase SQL Editor để nâng cấp từ 1 nhân vật -> nhiều nhân vật
-- (Giữ nguyên toàn bộ dữ liệu mảnh ghép bạn và mọi người đã nhập trước đó)

-- 1. Tạo bảng characters
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.characters enable row level security;

drop policy if exists "Mọi người có thể xem danh sách nhân vật" on public.characters;
create policy "Mọi người có thể xem danh sách nhân vật"
  on public.characters for select
  using (true);

drop policy if exists "Người dùng tự thêm nhân vật của mình" on public.characters;
create policy "Người dùng tự thêm nhân vật của mình"
  on public.characters for insert
  with check (auth.uid() = user_id);

drop policy if exists "Người dùng tự sửa nhân vật của mình" on public.characters;
create policy "Người dùng tự sửa nhân vật của mình"
  on public.characters for update
  using (auth.uid() = user_id);

drop policy if exists "Người dùng tự xóa nhân vật của mình" on public.characters;
create policy "Người dùng tự xóa nhân vật của mình"
  on public.characters for delete
  using (auth.uid() = user_id);

-- 2. Tạo nhân vật mặc định cho tất cả tài khoản đã tồn tại (nếu chưa có)
insert into public.characters (user_id, name, is_default)
select p.id, 'Nhân vật chính', true
from public.profiles p
where not exists (
  select 1 from public.characters c where c.user_id = p.id
);

-- 3. Thêm cột character_id vào user_inventory và gán dữ liệu cũ vào nhân vật mặc định
alter table public.user_inventory
  add column if not exists character_id uuid references public.characters(id) on delete cascade;

update public.user_inventory ui
set character_id = c.id
from public.characters c
where c.user_id = ui.user_id
  and c.is_default = true
  and ui.character_id is null;

alter table public.user_inventory
  alter column character_id set not null;

-- Đổi khóa chính từ (user_id, piece_id) sang (character_id, piece_id)
alter table public.user_inventory drop constraint if exists user_inventory_pkey;
alter table public.user_inventory add primary key (character_id, piece_id);

-- 4. Bật Realtime và cấp quyền cho bảng characters
do $$
begin
  alter publication supabase_realtime add table public.characters;
exception
  when duplicate_object then null;
end $$;

grant select on public.characters to anon, authenticated;
grant insert, update, delete on public.characters to authenticated;
