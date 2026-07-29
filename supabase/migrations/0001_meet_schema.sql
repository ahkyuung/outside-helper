-- 약속시간 잡기 (Meet Scheduler) schema
-- Spec: docs/superpowers/specs/2026-07-28-meet-scheduler-design.md §5
--
-- NOT YET APPLIED. Apply after connecting Supabase (user, tomorrow):
--   supabase db push
--   -- or: supabase migration up
--
-- TODO (user, tomorrow): after applying, regenerate lib/database.types.ts:
--   supabase gen types typescript --linked > lib/database.types.ts
--
-- TODO (user, tomorrow): this file is numbered 0001_ per the implementation
-- plan; rename to a timestamp-prefixed name (supabase migration new's
-- convention) if the CLI you use expects that ordering scheme.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- rooms — one per created meeting. Creator-owned via Supabase Auth.
-- ---------------------------------------------------------------------------
create table if not exists public.rooms (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null references auth.users (id) on delete cascade,
	name text not null,
	headcount int,
	meet_start date not null,
	meet_end date not null,
	daily_start_hour int not null default 9,
	daily_end_hour int not null default 24,
	slot_minutes int not null default 60,
	invite_token text not null unique,
	created_at timestamptz not null default now()
);

create index if not exists rooms_owner_id_idx on public.rooms (owner_id);

alter table public.rooms enable row level security;

-- Owner-only CRUD. No public/anon select — participants join via
-- invite_token through the Server Action (service_role) seam, never a
-- direct client query against this table.
create policy rooms_owner_select on public.rooms
	for select using (owner_id = auth.uid());

create policy rooms_owner_insert on public.rooms
	for insert with check (owner_id = auth.uid());

create policy rooms_owner_update on public.rooms
	for update using (owner_id = auth.uid());

create policy rooms_owner_delete on public.rooms
	for delete using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- participants — anonymous room members (invite link + nickname, no login).
-- ---------------------------------------------------------------------------
create table if not exists public.participants (
	id uuid primary key default gen_random_uuid(),
	room_id uuid not null references public.rooms (id) on delete cascade,
	nickname text not null,
	is_owner boolean not null default false,
	secret uuid not null default gen_random_uuid(),
	address text,
	lat double precision,
	lng double precision,
	created_at timestamptz not null default now()
);

create index if not exists participants_room_id_idx on public.participants (room_id);

alter table public.participants enable row level security;

-- No anon/authenticated write policy at all — every read/write goes through
-- a Server Action using the service_role key. The select policy below is
-- only a convenience for the room owner (dashboard/SQL editor); the app
-- itself never queries this table as `authenticated`.
create policy participants_owner_select on public.participants
	for select using (
		room_id in (select id from public.rooms where owner_id = auth.uid())
	);

-- ---------------------------------------------------------------------------
-- availabilities — one row per (participant, slot) the participant picked.
-- ---------------------------------------------------------------------------
create table if not exists public.availabilities (
	id uuid primary key default gen_random_uuid(),
	participant_id uuid not null references public.participants (id) on delete cascade,
	room_id uuid not null references public.rooms (id) on delete cascade,
	-- Local wall-clock slot key (matches lib/meet/slots.ts Slot.iso, e.g.
	-- "2026-08-01T09:00:00") — NOT a true instant, so stored as `timestamp`
	-- (no time zone). Using `timestamptz` here would have Postgres interpret
	-- the offset-less string in the session time zone (UTC by default),
	-- silently shifting the stored wall-clock value. Deviates from spec §5's
	-- literal `timestamptz` intentionally — see Cycle 0 review finding.
	slot_start timestamp not null,
	unique (participant_id, slot_start)
);

create index if not exists availabilities_room_id_idx on public.availabilities (room_id);
create index if not exists availabilities_participant_id_idx on public.availabilities (participant_id);

alter table public.availabilities enable row level security;

create policy availabilities_owner_select on public.availabilities
	for select using (
		room_id in (select id from public.rooms where owner_id = auth.uid())
	);
