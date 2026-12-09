-- Rheo: shared labs. Paste into Supabase → SQL Editor → Run once.
-- Rheo stores only file names, folders, dates and links, plus what the lab types in. No file contents.

create table if not exists public.labs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text unique not null,
  data jsonb not null,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now(),
  updated_at text not null default now()::text
);

create table if not exists public.lab_members (
  lab_id uuid references public.labs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member',
  primary key (lab_id, user_id)
);

alter table public.labs enable row level security;
alter table public.lab_members enable row level security;

create or replace function public.is_member(p_lab uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from lab_members where lab_id = p_lab and user_id = auth.uid());
$$;

drop policy if exists "members read labs" on public.labs;
create policy "members read labs" on public.labs for select using (public.is_member(id));
drop policy if exists "members update labs" on public.labs;
create policy "members update labs" on public.labs for update using (public.is_member(id));
drop policy if exists "pi deletes labs" on public.labs;
create policy "pi deletes labs" on public.labs for delete using (created_by = auth.uid());
drop policy if exists "see own memberships" on public.lab_members;
create policy "see own memberships" on public.lab_members for select using (user_id = auth.uid());

-- Create a lab and make the caller its PI.
create or replace function public.create_lab(p_name text, p_join_code text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into labs (name, join_code, data, created_by) values (p_name, p_join_code, p_data, auth.uid()) returning id into new_id;
  update labs set data = jsonb_set(data, '{id}', to_jsonb(new_id::text)) where id = new_id;
  insert into lab_members (lab_id, user_id, role) values (new_id, auth.uid(), 'pi');
  return new_id;
end $$;

-- Join a lab with the code the PI shares. Adds the person to the lab's member list.
create or replace function public.join_lab(p_code text, p_name text, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare l labs%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into l from labs where join_code = p_code;
  if not found then return null; end if;
  insert into lab_members (lab_id, user_id) values (l.id, auth.uid()) on conflict do nothing;
  if not exists (select 1 from jsonb_array_elements(l.data->'members') m where m->>'id' = auth.uid()::text) then
    update labs set
      data = jsonb_set(data, '{members}', (data->'members') || jsonb_build_array(jsonb_build_object(
        'id', auth.uid()::text, 'name', p_name, 'email', p_email, 'role', 'member', 'status', 'active'))),
      updated_at = now()::text
    where id = l.id;
  end if;
  return l.id;
end $$;

-- Signed-in people reach their own labs through the rules above; visitors who are not signed in reach nothing.
grant select, update, delete on public.labs to authenticated;
grant select on public.lab_members to authenticated;
revoke all on public.labs, public.lab_members from anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.create_lab(text, text, jsonb) to authenticated;
grant execute on function public.join_lab(text, text, text) to authenticated;
