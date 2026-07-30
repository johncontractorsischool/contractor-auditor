create extension if not exists pgcrypto;

create type public.audit_run_status as enum ('queued','crawling','analyzing','scoring','completed','failed');
create type public.audit_check_status as enum ('passed','failed','warning','manual_verification','not_applicable','unable_to_verify');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.businesses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  cis_student_id text, business_name text not null, cslb_number text not null check (cslb_number ~ '^[0-9]{6,8}$'),
  phone text not null, email text not null, address text, service_areas text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.websites (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  url text not null, normalized_url text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id, normalized_url)
);
create table public.audit_runs (
  id uuid primary key default gen_random_uuid(), website_id uuid not null references public.websites(id) on delete cascade,
  status public.audit_run_status not null default 'queued', overall_score smallint check (overall_score between 0 and 100),
  readiness_label text, pages_discovered integer not null default 0, pages_crawled integer not null default 0,
  current_step text, started_at timestamptz, completed_at timestamptz, error_code text, user_safe_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index one_active_audit_per_website on public.audit_runs(website_id) where status in ('queued','crawling','analyzing','scoring');
create index audit_runs_website_created on public.audit_runs(website_id, created_at desc);
create index audit_runs_status on public.audit_runs(status);
create table public.audit_pages (
  id uuid primary key default gen_random_uuid(), audit_run_id uuid not null references public.audit_runs(id) on delete cascade,
  url text not null, final_url text, page_title text, http_status integer, meta_description text, extracted_text text,
  headings jsonb not null default '[]', links jsonb not null default '[]', forms jsonb not null default '[]',
  images jsonb not null default '[]', detected_contacts jsonb not null default '{}', crawl_error text,
  created_at timestamptz not null default now(), unique(audit_run_id, url)
);
create index audit_pages_run on public.audit_pages(audit_run_id);
create table public.audit_checks (
  id uuid primary key default gen_random_uuid(), audit_run_id uuid not null references public.audit_runs(id) on delete cascade,
  check_key text not null, category text not null, title text not null, status public.audit_check_status not null,
  weight numeric(8,2) not null, points_awarded numeric(8,2) not null, verification_method text not null,
  evidence jsonb not null default '[]', recommendation text not null, priority text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(audit_run_id, check_key)
);
create index audit_checks_report on public.audit_checks(audit_run_id, status, priority);
create table public.audit_artifacts (
  id uuid primary key default gen_random_uuid(), audit_run_id uuid not null references public.audit_runs(id) on delete cascade,
  artifact_type text not null, storage_path text not null, metadata jsonb not null default '{}',
  created_at timestamptz not null default now(), unique(audit_run_id, artifact_type)
);
create table public.integrations (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id) on delete cascade,
  provider text not null, status text not null, external_account_id text, encrypted_credentials bytea,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(business_id, provider)
);
revoke all on public.integrations from anon, authenticated;
create table public.audit_jobs (
  id uuid primary key default gen_random_uuid(), audit_run_id uuid not null unique references public.audit_runs(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade, attempts integer not null default 0,
  available_at timestamptz not null default now(), locked_until timestamptz, worker_id text, last_error text,
  completed_at timestamptz, created_at timestamptz not null default now()
);
create index audit_jobs_claim on public.audit_jobs(available_at) where completed_at is null;

create or replace function public.claim_audit_job(p_worker_id text)
returns table(id uuid, audit_run_id uuid, website_id uuid, attempts integer)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with candidate as (
    select j.id from audit_jobs j where j.completed_at is null and j.available_at <= now()
      and (j.locked_until is null or j.locked_until < now())
    order by j.available_at for update skip locked limit 1
  ), claimed as (
    update audit_jobs j set locked_until = now() + interval '5 minutes', worker_id = p_worker_id, attempts = j.attempts + 1
    from candidate c where j.id = c.id returning j.*
  ) select claimed.id, claimed.audit_run_id, claimed.website_id, claimed.attempts from claimed;
end $$;
revoke all on function public.claim_audit_job(text) from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.websites enable row level security;
alter table public.audit_runs enable row level security;
alter table public.audit_pages enable row level security;
alter table public.audit_checks enable row level security;
alter table public.audit_artifacts enable row level security;
alter table public.integrations enable row level security;
alter table public.audit_jobs enable row level security;
create policy own_profile on public.profiles using (id = auth.uid()) with check (id = auth.uid());
create policy own_business on public.businesses using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_website on public.websites using (exists(select 1 from businesses b where b.id=business_id and b.user_id=auth.uid()));
create policy own_run_read on public.audit_runs for select using (exists(select 1 from websites w join businesses b on b.id=w.business_id where w.id=website_id and b.user_id=auth.uid()));
create policy own_page_read on public.audit_pages for select using (exists(select 1 from audit_runs r join websites w on w.id=r.website_id join businesses b on b.id=w.business_id where r.id=audit_run_id and b.user_id=auth.uid()));
create policy own_check_read on public.audit_checks for select using (exists(select 1 from audit_runs r join websites w on w.id=r.website_id join businesses b on b.id=w.business_id where r.id=audit_run_id and b.user_id=auth.uid()));
create policy own_artifact_read on public.audit_artifacts for select using (exists(select 1 from audit_runs r join websites w on w.id=r.website_id join businesses b on b.id=w.business_id where r.id=audit_run_id and b.user_id=auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('audit-screenshots','audit-screenshots',false,5242880,array['image/png']) on conflict (id) do nothing;
create policy own_screenshot_read on storage.objects for select using (
  bucket_id='audit-screenshots' and exists(
    select 1 from audit_artifacts a join audit_runs r on r.id=a.audit_run_id join websites w on w.id=r.website_id
    join businesses b on b.id=w.business_id where a.storage_path=name and b.user_id=auth.uid()
  )
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger businesses_touch before update on public.businesses for each row execute function public.touch_updated_at();
create trigger websites_touch before update on public.websites for each row execute function public.touch_updated_at();
create trigger audit_runs_touch before update on public.audit_runs for each row execute function public.touch_updated_at();
create trigger audit_checks_touch before update on public.audit_checks for each row execute function public.touch_updated_at();
