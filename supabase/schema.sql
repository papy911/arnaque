-- Schéma Supabase optionnel (offre gratuite) pour Vigie
-- Par défaut, Vigie stocke tout sur l'appareil (localStorage).
-- Si l'utilisateur active la synchronisation ou le signalement communautaire, ces tables appliquent le Row Level Security (RLS).

create table if not exists public.user_sync_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  level text not null check (level in ('safe', 'caution', 'danger')),
  type_arnaque text not null,
  masked_excerpt text not null,
  created_at timestamptz not null default now()
);

alter table public.user_sync_history enable row level security;

create policy "Chaque utilisateur lit uniquement son historique"
  on public.user_sync_history for select
  using (auth.uid() = user_id);

create policy "Chaque utilisateur ajoute uniquement à son historique"
  on public.user_sync_history for insert
  with check (auth.uid() = user_id);

create policy "Chaque utilisateur supprime son historique en un geste"
  on public.user_sync_history for delete
  using (auth.uid() = user_id);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  signature text not null,
  type_arnaque text not null,
  anonymized_excerpt text not null,
  phone_hash text,
  reporters_count integer not null default 1,
  moderation_status text not null default 'pending' check (moderation_status in ('pending', 'approved', 'disputed')),
  dispute_reason text,
  created_at timestamptz not null default now()
);

alter table public.community_reports enable row level security;

-- Lecture publique uniquement des signalements approuvés par la modération
create policy "Lecture publique des signalements modérés"
  on public.community_reports for select
  using (moderation_status = 'approved');

-- Insertion anonymisée autorisée
create policy "Ajout anonymisé soumis à modération"
  on public.community_reports for insert
  with check (moderation_status = 'pending');
