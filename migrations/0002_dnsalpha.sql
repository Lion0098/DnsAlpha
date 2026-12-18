create table if not exists workspaces (
  id text primary key,
  owner_id text not null unique,
  name text not null default 'DnsAlpha',
  install_code text not null unique,
  announcement text not null default '',
  maintenance boolean not null default false,
  min_app_version text not null default '1.0.0',
  default_dns_id text,
  created_at timestamptz not null default now()
);

create table if not exists dns_profiles (
  id text primary key,
  owner_id text not null references workspaces (owner_id) on delete cascade,
  name text not null,
  primary_dns text not null,
  secondary_dns text not null,
  dot_host text not null default '',
  category text not null default 'general',
  games text not null default '',
  region text not null default '',
  priority integer not null default 100,
  enabled boolean not null default true,
  notes text not null default '',
  expected_ping_ms integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dns_profiles_owner_idx on dns_profiles (owner_id, priority);

create table if not exists app_users (
  id text primary key,
  owner_id text not null references workspaces (owner_id) on delete cascade,
  username text not null,
  display_name text not null default '',
  password_hash text not null,
  status text not null default 'active',
  plan text not null default 'free',
  selected_dns_id text,
  notes text not null default '',
  device_name text not null default '',
  app_version text not null default '',
  last_ping_ms integer,
  last_game text not null default '',
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, username)
);

create index if not exists app_users_owner_seen_idx on app_users (owner_id, last_seen_at desc);

create table if not exists app_tokens (
  id text primary key,
  user_id text not null references app_users (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index if not exists app_tokens_user_idx on app_tokens (user_id, created_at desc);

create table if not exists heartbeats (
  id text primary key,
  owner_id text not null,
  user_id text not null references app_users (id) on delete cascade,
  dns_id text,
  ping_ms integer,
  game text not null default '',
  network text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists heartbeats_owner_created_idx on heartbeats (owner_id, created_at desc);
create index if not exists heartbeats_user_created_idx on heartbeats (user_id, created_at desc);
