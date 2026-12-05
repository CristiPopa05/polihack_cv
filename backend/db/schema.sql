-- Full JobPilot schema for Supabase / PostgreSQL. Idempotent: safe to re-run.
-- Run it in Supabase -> SQL Editor on a fresh project, or let the backend apply it
-- at startup (it does so automatically when DATABASE_URL is set).

create table if not exists public.users (
    id            text primary key default gen_random_uuid()::text,
    email         text not null unique,
    password_hash text not null default '',
    full_name     text not null default '',
    created_at    timestamptz not null default now()
);

create table if not exists public.master_profiles (
    user_id     text primary key references public.users(id) on delete cascade,
    profile     jsonb not null default '{}'::jsonb,
    is_complete boolean not null default false,
    updated_at  timestamptz not null default now()
);

create table if not exists public.interview_messages (
    id         bigserial primary key,
    user_id    text not null references public.users(id) on delete cascade,
    role       text not null check (role in ('user', 'assistant')),
    content    text not null,
    created_at timestamptz not null default now()
);
create index if not exists idx_interview_messages_user_id
    on public.interview_messages (user_id, id);

-- Job catalog. owner_id is null for shared catalog jobs and set for jobs a user added.
create table if not exists public.jobs (
    id          text primary key,
    title       text not null,
    company     text not null,
    location    text not null default '',
    work_mode   text not null default '',
    level       text not null default '',
    platform    text not null default '',
    salary      text not null default '',
    apply_url   text not null default '',
    apply_email text not null default '',
    description text not null,
    requirements jsonb not null default '[]'::jsonb,
    created_at  timestamptz not null default now()
);
alter table public.jobs
    add column if not exists owner_id text references public.users(id) on delete cascade;
alter table public.jobs
    add column if not exists required_skills jsonb not null default '[]'::jsonb;
create index if not exists idx_jobs_owner_id on public.jobs (owner_id);
-- source: 'catalog' (shipped demo jobs), 'user' (added by hand), 'search' (job search results).
alter table public.jobs
    add column if not exists source text not null default 'catalog';
alter table public.jobs
    add column if not exists published_at text not null default '';
alter table public.jobs
    add column if not exists description_complete boolean not null default false;

create table if not exists public.job_matches (
    user_id          text not null references public.users(id) on delete cascade,
    job_id           text not null references public.jobs(id) on delete cascade,
    overall_score    integer not null check (overall_score between 0 and 100),
    skills_score     integer check (skills_score between 0 and 100),
    experience_score integer check (experience_score between 0 and 100),
    role_fit_score   integer check (role_fit_score between 0 and 100),
    matched_skills   jsonb not null default '[]'::jsonb,
    missing_skills   jsonb not null default '[]'::jsonb,
    why_it_fits      text not null default '',
    created_at       timestamptz not null default now(),
    primary key (user_id, job_id)
);

create table if not exists public.applications (
    id            bigserial primary key,
    user_id       text not null references public.users(id) on delete cascade,
    job_id        text not null,
    job_data      jsonb not null,
    tailored_cv   jsonb not null,
    match_score   integer check (match_score between 0 and 100),
    channel       text not null default 'email',
    apply_target  text not null default '',
    cover_subject text not null default '',
    cover_message text not null default '',
    pdf_path      text not null default '',
    status        text not null default 'ready' check (
        status in ('ready', 'pending', 'applied', 'sent', 'interview', 'rejected', 'error')
    ),
    error_reason  text not null default '',
    sent_at       timestamptz,
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now(),
    unique (user_id, job_id)
);
create index if not exists idx_applications_user_id
    on public.applications (user_id, created_at desc);

-- Only the backend (postgres role, which bypasses RLS) may touch these tables.
-- With RLS on and no policies, Supabase's public REST API (anon key) sees nothing,
-- so password hashes and CVs are never exposed through it.
alter table public.users              enable row level security;
alter table public.master_profiles    enable row level security;
alter table public.interview_messages enable row level security;
alter table public.jobs               enable row level security;
alter table public.job_matches        enable row level security;
alter table public.applications       enable row level security;
