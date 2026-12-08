-- Manga: um documento por assunto e por pessoa (perfil, pesos, cozinha, compras, avisos e um por dia).
-- Rodar uma vez no SQL Editor do mesmo projeto do Aranda.
create table if not exists public.manga_docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.manga_docs enable row level security;

drop policy if exists "manga_docs: cada pessoa só acessa os próprios" on public.manga_docs;
create policy "manga_docs: cada pessoa só acessa os próprios" on public.manga_docs
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
