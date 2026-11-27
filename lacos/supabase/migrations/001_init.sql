-- Laços da Sorte — estrutura inicial
create extension if not exists pgcrypto;

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  name text not null check (char_length(btrim(name)) between 2 and 40),
  code_hash text,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  revealed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index participants_name_key on public.participants (lower(btrim(name)));

create table public.draw_settings (
  id int primary key default 1 check (id = 1),
  draw_done boolean not null default false,
  drawn_at timestamptz
);
insert into public.draw_settings (id) values (1);

create table public.draw_results (
  giver_id uuid primary key references public.participants(id) on delete restrict,
  receiver_id uuid not null unique references public.participants(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (giver_id <> receiver_id)
);

-- RLS ligado e SEM políticas: anon/authenticated não leem nem escrevem nada.
-- Todo acesso passa pelas funções de servidor (service role).
alter table public.participants enable row level security;
alter table public.draw_settings enable row level security;
alter table public.draw_results enable row level security;
revoke all on public.participants, public.draw_settings, public.draw_results from anon, authenticated;

-- Bloqueia inclusão/remoção de participantes depois do sorteio (defesa extra no banco)
create function public.block_changes_after_draw() returns trigger
language plpgsql as $$
begin
  if (select draw_done from public.draw_settings where id = 1) then
    raise exception 'DRAW_DONE';
  end if;
  return coalesce(new, old);
end $$;
create trigger participants_lock before insert or delete on public.participants
  for each row execute function public.block_changes_after_draw();

-- Impede alterar ou apagar resultados depois de salvos
create function public.block_result_changes() returns trigger
language plpgsql as $$
begin raise exception 'RESULTS_LOCKED'; end $$;
create trigger results_immutable before update or delete on public.draw_results
  for each row execute function public.block_result_changes();

-- Sorteio atômico: tudo ou nada, uma única vez.
create function public.run_draw(pairs jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform 1 from draw_settings where id = 1 for update;
  if (select draw_done from draw_settings where id = 1) then raise exception 'DRAW_DONE'; end if;
  select count(*) into n from participants;
  if n < 3 then raise exception 'MIN_PARTICIPANTS'; end if;
  if jsonb_array_length(pairs) <> n then raise exception 'INVALID_DRAW'; end if;
  if exists (select 1 from participants where code_hash is null) then raise exception 'MISSING_CODES'; end if;
  insert into draw_results (giver_id, receiver_id)
    select (e->>'giver')::uuid, (e->>'receiver')::uuid from jsonb_array_elements(pairs) e;
  update draw_settings set draw_done = true, drawn_at = now() where id = 1;
end $$;
revoke execute on function public.run_draw(jsonb) from public, anon, authenticated;

-- Participantes iniciais (códigos são gerados depois, no painel do organizador)
insert into public.participants (name) values
  ('Gabriella'), ('Belle'), ('Guilherme'), ('Gustavo'),
  ('Charles'), ('Vinnicius'), ('Gabriele'), ('Tia Lu');
