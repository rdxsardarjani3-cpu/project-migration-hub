create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select _user_id = auth.uid()
    and exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.admin_emails (
  email text primary key
);
grant all on public.admin_emails to service_role;
alter table public.admin_emails enable row level security;

create or replace function public.grant_listed_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_roles (user_id, role)
  select u.id, 'admin'::public.app_role from auth.users u where lower(u.email) = lower(new.email)
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.grant_listed_admin() from public, anon, authenticated;
create trigger on_admin_email_listed after insert on public.admin_emails
  for each row execute function public.grant_listed_admin();

insert into public.admin_emails (email) values ('nadianawaz574@gmail.com') on conflict do nothing;

create table public.legacy_user_imports (
  legacy_user_id uuid primary key,
  email text not null unique,
  role public.app_role not null default 'user',
  cloud_user_id uuid unique,
  claimed_at timestamptz
);
grant all on public.legacy_user_imports to service_role;
alter table public.legacy_user_imports enable row level security;

create table public.novel_stats (
  novel_slug text primary key,
  views bigint not null default 0,
  pdf_reads bigint not null default 0,
  pdf_downloads bigint not null default 0,
  updated_at timestamptz not null default now()
);
grant all on public.novel_stats to service_role;
alter table public.novel_stats enable row level security;

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  novel_slug text not null,
  name text not null check (char_length(name) between 1 and 60),
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  owner_liked boolean not null default false
);
create index reviews_novel_idx on public.reviews (novel_slug, created_at desc);
grant select, insert, delete on public.reviews to authenticated;
grant update (reply, replied_at, owner_liked) on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "Admins read reviews" on public.reviews for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete reviews" on public.reviews for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins reply to reviews" on public.reviews for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Signed-in readers can review" on public.reviews for insert to authenticated
  with check (
    user_id = auth.uid()
    and novel_slug ~ '^[a-z0-9-]+$' and char_length(novel_slug) <= 200
  );

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  contact text not null default '' check (char_length(contact) <= 120),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now()
);
grant insert on public.feedback to anon, authenticated;
grant select, delete on public.feedback to authenticated;
grant all on public.feedback to service_role;
alter table public.feedback enable row level security;
create policy "Anyone can send valid feedback" on public.feedback for insert to anon, authenticated
  with check (
    char_length(btrim(name)) between 1 and 80
    and char_length(btrim(message)) between 1 and 2000
    and char_length(contact) <= 120
  );
create policy "Admins read feedback" on public.feedback for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete feedback" on public.feedback for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create table public.novel_pdfs (
  novel_slug text primary key,
  file_path text not null,
  file_size bigint,
  uploaded_at timestamptz not null default now()
);
grant select, insert, update, delete on public.novel_pdfs to authenticated;
grant all on public.novel_pdfs to service_role;
alter table public.novel_pdfs enable row level security;
create policy "Admins read pdfs" on public.novel_pdfs for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins add pdfs" on public.novel_pdfs for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update pdfs" on public.novel_pdfs for update to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete pdfs" on public.novel_pdfs for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create table public.catalog_categories (
  slug text primary key check (slug ~ '^[a-z0-9-]+$' and char_length(slug) <= 80),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.catalog_categories to anon, authenticated;
grant insert, update, delete on public.catalog_categories to authenticated;
grant all on public.catalog_categories to service_role;
alter table public.catalog_categories enable row level security;
create policy "Catalog categories are public" on public.catalog_categories for select to anon, authenticated using (true);
create policy "Admins add catalog categories" on public.catalog_categories for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update catalog categories" on public.catalog_categories for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete catalog categories" on public.catalog_categories for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.catalog_novels (
  slug text primary key check (slug ~ '^[a-z0-9-]+$' and char_length(slug) <= 200),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  urdu text check (urdu is null or char_length(urdu) <= 200),
  subtitle text check (subtitle is null or char_length(subtitle) <= 300),
  author text check (author is null or char_length(author) <= 120),
  cats text[] not null default '{}',
  format text not null default 'series' check (format in ('series', 'complete')),
  playlist text check (playlist is null or playlist ~ '^[A-Za-z0-9_-]{10,64}$'),
  hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  cover_url text check (
    cover_url is null
    or (char_length(cover_url) <= 1000 and (cover_url ~ '^https://' or cover_url ~ '^cover:[A-Za-z0-9/_.-]+$'))
  ),
  shelf text check (shelf is null or shelf in ('short','complete','ongoing')),
  cover_color text check (cover_color is null or cover_color ~ '^#[0-9a-fA-F]{6}$')
);
grant select on public.catalog_novels to anon, authenticated;
grant insert, update, delete on public.catalog_novels to authenticated;
grant all on public.catalog_novels to service_role;
alter table public.catalog_novels enable row level security;
create policy "Catalog novels are public" on public.catalog_novels for select to anon, authenticated using (true);
create policy "Admins add catalog novels" on public.catalog_novels for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update catalog novels" on public.catalog_novels for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete catalog novels" on public.catalog_novels for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.catalog_videos (
  video_id text primary key,
  novel_slug text not null check (novel_slug ~ '^[a-z0-9-]+$' and char_length(novel_slug) <= 200),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  ep integer check (ep is null or ep between 0 and 10000),
  season integer check (season is null or season between 0 and 100),
  duration_sec integer not null default 0 check (duration_sec >= 0),
  views bigint not null default 0 check (views >= 0),
  hidden boolean not null default false,
  published_at timestamptz,
  source text not null default 'youtube',
  share_url text check (share_url is null or (char_length(share_url) <= 500 and share_url ~ '^https://')),
  thumb_url text check (thumb_url is null or (char_length(thumb_url) <= 500 and thumb_url ~ '^https://')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_videos_source_check
    check (source = any (array['youtube'::text, 'gdrive'::text, 'terabox'::text])),
  constraint catalog_videos_video_id_check check (
    (source = 'youtube' and video_id ~ '^[A-Za-z0-9_-]{11}$')
    or (source = 'gdrive' and video_id ~ '^gd-[A-Za-z0-9_-]{20,100}$')
    or (source = 'terabox' and video_id ~ '^tb-[A-Za-z0-9_-]{4,80}$')
  )
);
create index catalog_videos_novel_idx on public.catalog_videos (novel_slug);
grant select on public.catalog_videos to anon, authenticated;
grant insert, update, delete on public.catalog_videos to authenticated;
grant all on public.catalog_videos to service_role;
alter table public.catalog_videos enable row level security;
create policy "Catalog videos are public" on public.catalog_videos for select to anon, authenticated using (true);
create policy "Admins add catalog videos" on public.catalog_videos for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update catalog videos" on public.catalog_videos for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete catalog videos" on public.catalog_videos for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  country_code text,
  constraint profiles_username_format check (
    username = lower(username)
    and username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'
  ),
  constraint profiles_username_unique unique (username),
  constraint profiles_country_code_valid check (country_code is null or country_code = any(string_to_array('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW', ' ')))
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = user_id);
create policy "Users create own profile" on public.profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.reader_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  reply text check (reply is null or char_length(reply) <= 1000),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
create index reader_requests_created_idx on public.reader_requests (created_at desc);
grant select (id, name, message, reply, replied_at, created_at) on public.reader_requests to authenticated;
grant insert (name, message) on public.reader_requests to authenticated;
grant update (reply, replied_at) on public.reader_requests to authenticated;
grant delete on public.reader_requests to authenticated;
grant all on public.reader_requests to service_role;
alter table public.reader_requests enable row level security;
create policy "Readers see own requests, owner sees all" on public.reader_requests for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Signed-in readers can request" on public.reader_requests for insert to authenticated
  with check (user_id = auth.uid());
create policy "Owner replies to requests" on public.reader_requests for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Owner deletes requests" on public.reader_requests for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  months integer not null default 1 check (months between 1 and 60),
  price numeric(10,2) not null default 0 check (price >= 0),
  currency text not null default 'PKR',
  description text,
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.membership_plans to anon, authenticated;
grant insert, update, delete on public.membership_plans to authenticated;
grant all on public.membership_plans to service_role;
alter table public.membership_plans enable row level security;
create policy "Visitors see active plans" on public.membership_plans for select to anon using (active);
create policy "Readers see active plans, owner sees all" on public.membership_plans for select to authenticated using (active or public.has_role(auth.uid(), 'admin'));
create policy "Admins manage plans" on public.membership_plans for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.membership_settings (
  id integer primary key default 1 check (id = 1),
  whatsapp_number text,
  trial_days integer not null default 0 check (trial_days between 0 and 365),
  updated_at timestamptz not null default now()
);
insert into public.membership_settings (id) values (1);
grant select, update on public.membership_settings to authenticated;
grant all on public.membership_settings to service_role;
alter table public.membership_settings enable row level security;
create policy "Admins read settings" on public.membership_settings for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins update settings" on public.membership_settings for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.paid_novels (
  novel_slug text primary key,
  whole boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.paid_novels to authenticated;
grant all on public.paid_novels to service_role;
alter table public.paid_novels enable row level security;
create policy "Admins read paid novels" on public.paid_novels for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins manage paid novels" on public.paid_novels for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.paid_episodes (
  episode_id text primary key,
  novel_slug text not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.paid_episodes to authenticated;
grant all on public.paid_episodes to service_role;
alter table public.paid_episodes enable row level security;
create policy "Admins read paid episodes" on public.paid_episodes for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins manage paid episodes" on public.paid_episodes for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.member_keys (
  user_id uuid primary key,
  key text not null unique,
  email text,
  created_at timestamptz not null default now()
);
grant select on public.member_keys to authenticated;
grant all on public.member_keys to service_role;
alter table public.member_keys enable row level security;
create policy "Read own key or admin" on public.member_keys for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  plan_id uuid,
  plan_name text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  is_trial boolean not null default false,
  approved_by uuid,
  created_at timestamptz not null default now()
);
create index memberships_user_idx on public.memberships (user_id, ends_at desc);
grant select, delete on public.memberships to authenticated;
grant all on public.memberships to service_role;
alter table public.memberships enable row level security;
create policy "Read own memberships or admin" on public.memberships for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admins remove memberships" on public.memberships for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  plan_id uuid,
  plan_name text not null,
  months int not null,
  amount numeric not null,
  currency text not null default 'PKR',
  tracker text unique,
  status text not null default 'pending',
  reference text,
  membership_id uuid,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index payments_user_idx on public.payments (user_id, created_at desc);
grant select on public.payments to authenticated;
grant all on public.payments to service_role;
alter table public.payments enable row level security;
create policy "Read own payments or admin" on public.payments for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.payment_server_keys (id int primary key default 1 check (id = 1), token_hash text not null);
grant all on public.payment_server_keys to service_role;
alter table public.payment_server_keys enable row level security;
insert into public.payment_server_keys (token_hash) values ('8d0bec67ce4774ed4710a73a730ee979a176c54cab5ff3437ed2280907e3d130');

create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  owner_photo text check (owner_photo is null or char_length(owner_photo) <= 1000),
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "Visitors read the site settings row" on public.site_settings for select to anon, authenticated using (id = 1);
create policy "Admins update site settings" on public.site_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));
insert into public.site_settings (id) values (1) on conflict do nothing;

create table public.account_sessions (
  user_id uuid primary key,
  session_id uuid not null,
  updated_at timestamptz not null default now()
);
comment on column public.account_sessions.session_id is 'Current reader device identifier; the owner account is exempt.';
grant select on public.account_sessions to authenticated;
grant all on public.account_sessions to service_role;
alter table public.account_sessions enable row level security;

create or replace function public.bump_stat(_slug text, _kind text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _slug is null or length(_slug) > 200 or _slug !~ '^[a-z0-9-]+$' then
    raise exception 'invalid slug';
  end if;
  insert into public.novel_stats (novel_slug) values (_slug) on conflict do nothing;
  if _kind = 'view' then
    update public.novel_stats set views = views + 1, updated_at = now() where novel_slug = _slug;
  elsif _kind = 'pdf_read' then
    update public.novel_stats set pdf_reads = pdf_reads + 1, updated_at = now() where novel_slug = _slug;
  elsif _kind = 'pdf_download' then
    update public.novel_stats set pdf_downloads = pdf_downloads + 1, updated_at = now() where novel_slug = _slug;
  else
    raise exception 'invalid kind';
  end if;
end;
$$;
revoke all on function public.bump_stat(text, text) from public;
grant execute on function public.bump_stat(text, text) to anon, authenticated;

create function public.get_novel_reviews(_slug text)
returns table (id uuid, name text, rating smallint, comment text, created_at timestamptz, reply text, replied_at timestamptz, owner_liked boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.rating, r.comment, r.created_at, r.reply, r.replied_at, r.owner_liked
  from public.reviews r
  where _slug is not null and length(_slug) <= 200 and _slug ~ '^[a-z0-9-]+$' and r.novel_slug = _slug
  order by r.created_at desc limit 50
$$;
create function public.get_latest_reviews()
returns table (id uuid, novel_slug text, name text, rating smallint, comment text, created_at timestamptz, reply text, replied_at timestamptz, owner_liked boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.novel_slug, r.name, r.rating, r.comment, r.created_at, r.reply, r.replied_at, r.owner_liked
  from public.reviews r order by r.created_at desc limit 6
$$;
create function public.get_novel_rating(_slug text)
returns table (avg_rating numeric, rating_count int)
language sql stable security definer set search_path = public as $$
  select coalesce(round(avg(r.rating)::numeric, 2), 0), count(*)::int
  from public.reviews r
  where _slug is not null and length(_slug) <= 200 and _slug ~ '^[a-z0-9-]+$'
    and r.novel_slug = _slug
$$;
create function public.get_novel_stats(_slug text)
returns table (views bigint, pdf_reads bigint, pdf_downloads bigint)
language sql stable security definer set search_path = public as $$
  select s.views, s.pdf_reads, s.pdf_downloads
  from public.novel_stats s
  where _slug is not null and length(_slug) <= 200 and _slug ~ '^[a-z0-9-]+$'
    and s.novel_slug = _slug
$$;
create function public.list_novel_pdfs()
returns table (novel_slug text, file_size bigint, uploaded_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.novel_slug, p.file_size, p.uploaded_at
  from public.novel_pdfs p
  order by p.uploaded_at desc
  limit 1000
$$;
revoke all on function public.get_novel_reviews(text) from public;
revoke all on function public.get_latest_reviews() from public;
revoke all on function public.get_novel_rating(text) from public;
revoke all on function public.get_novel_stats(text) from public;
revoke all on function public.list_novel_pdfs() from public;
grant execute on function public.get_novel_reviews(text) to anon, authenticated;
grant execute on function public.get_latest_reviews() to anon, authenticated;
grant execute on function public.get_novel_rating(text) to anon, authenticated;
grant execute on function public.get_novel_stats(text) to anon, authenticated;
grant execute on function public.list_novel_pdfs() to anon, authenticated;

create function public.get_member_counts()
returns table (total_members bigint, signed_in_members bigint)
language sql stable security definer set search_path = public as $$
  select count(*), count(*) filter (where u.last_sign_in_at is not null)
  from auth.users u
  where lower(coalesce(u.email, '')) !~ '^agent-test\+[a-z0-9]+@example\.com$'
$$;
revoke all on function public.get_member_counts() from public;
grant execute on function public.get_member_counts() to anon, authenticated;

create or replace function public.get_reader_requests()
returns table(id uuid, name text, message text, reply text, replied_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.message, r.reply, r.replied_at, r.created_at
  from public.reader_requests r
  order by r.created_at desc
  limit 300
$$;
revoke all on function public.get_reader_requests() from public;
grant execute on function public.get_reader_requests() to anon, authenticated;

create or replace function public.is_username_available(_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = lower(trim(_name)))
$$;
revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

create function public.get_reader_countries()
returns table(country_code text, readers bigint)
language sql stable security definer set search_path = public as $$
  select p.country_code, count(*) from public.profiles p
  where p.country_code is not null
  group by p.country_code order by count(*) desc, p.country_code;
$$;
revoke all on function public.get_reader_countries() from public;
grant execute on function public.get_reader_countries() to anon, authenticated, service_role;

create function public.get_membership_settings()
returns table (whatsapp_number text, trial_days integer)
language sql stable security definer set search_path = public as $$
  select s.whatsapp_number, s.trial_days from public.membership_settings s where s.id = 1
$$;
create function public.get_paid_rules()
returns table (kind text, ref text, whole boolean)
language sql stable security definer set search_path = public as $$
  select 'novel', n.novel_slug, n.whole from public.paid_novels n
  union all
  select 'episode', e.episode_id, null::boolean from public.paid_episodes e
$$;
revoke all on function public.get_membership_settings() from public;
revoke all on function public.get_paid_rules() from public;
grant execute on function public.get_membership_settings() to anon, authenticated;
grant execute on function public.get_paid_rules() to anon, authenticated;

create table public.free_members (
  user_id uuid primary key,
  email text not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, delete on public.free_members to authenticated;
grant all on public.free_members to service_role;
alter table public.free_members enable row level security;
create policy "Read own free access or admin" on public.free_members for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admins end free access" on public.free_members for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create or replace function public.can_read_novel(_slug text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.paid_novels where novel_slug = _slug)
    or public.has_role(auth.uid(), 'admin')
    or exists (select 1 from public.memberships where user_id = auth.uid() and ends_at > now())
    or exists (select 1 from public.free_members where user_id = auth.uid());
$$;
revoke all on function public.can_read_novel(text) from public;
grant execute on function public.can_read_novel(text) to anon, authenticated, service_role;

create function public.grant_free_access(_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid; _mail text;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only the owner can give free access' using errcode = '42501';
  end if;
  select u.id, u.email into _uid, _mail from auth.users u
    where lower(u.email) = lower(trim(_email)) limit 1;
  if _uid is null then
    raise exception 'No account with this email' using errcode = 'P0002';
  end if;
  insert into public.free_members (user_id, email, created_by)
  values (_uid, _mail, auth.uid())
  on conflict (user_id) do nothing;
  return _uid;
end;
$$;
revoke all on function public.grant_free_access(text) from public, anon;
grant execute on function public.grant_free_access(text) to authenticated, service_role;

create function public.is_registered_pdf(_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.novel_pdfs where file_path = _path and public.can_read_novel(novel_slug))
$$;
revoke all on function public.is_registered_pdf(text) from public;
grant execute on function public.is_registered_pdf(text) to anon, authenticated;

create function public.get_pdf_drive_id(_slug text)
returns text language sql stable security definer set search_path = public as $$
  select substring(p.file_path from 8)
  from public.novel_pdfs p
  where p.novel_slug = _slug and p.file_path like 'gdrive:%' and public.can_read_novel(_slug)
$$;
revoke all on function public.get_pdf_drive_id(text) from public;
grant execute on function public.get_pdf_drive_id(text) to anon, authenticated;

create or replace function public.is_registered_cover(_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.catalog_novels where cover_url = 'cover:' || _path)
      or exists (select 1 from public.site_settings where owner_photo = 'cover:' || _path)
$$;
revoke all on function public.is_registered_cover(text) from public;
grant execute on function public.is_registered_cover(text) to anon, authenticated, service_role;

create or replace function public.get_all_novel_views()
returns table(novel_slug text, views bigint)
language sql stable security definer set search_path = public as $$
  select s.novel_slug, s.views from public.novel_stats s where s.views > 0
$$;
revoke execute on function public.get_all_novel_views() from public;
grant execute on function public.get_all_novel_views() to anon, authenticated, service_role;

create policy "Admins read novel pdfs" on storage.objects for select to authenticated
  using (bucket_id = 'novel-pdfs' and public.has_role(auth.uid(), 'admin'));
create policy "Admins upload novel pdfs" on storage.objects for insert to authenticated
  with check (bucket_id = 'novel-pdfs' and public.has_role(auth.uid(), 'admin'));
create policy "Admins update novel pdfs" on storage.objects for update to authenticated
  using (bucket_id = 'novel-pdfs' and public.has_role(auth.uid(), 'admin'));
create policy "Admins delete novel pdfs" on storage.objects for delete to authenticated
  using (bucket_id = 'novel-pdfs' and public.has_role(auth.uid(), 'admin'));
create policy "Visitors read registered novel pdfs" on storage.objects for select to anon, authenticated
  using (bucket_id = 'novel-pdfs' and public.is_registered_pdf(name));

create policy "Admins upload novel covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'novel-covers' and public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Admins update novel covers" on storage.objects for update to authenticated
  using (bucket_id = 'novel-covers' and public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (bucket_id = 'novel-covers' and public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Admins delete novel covers" on storage.objects for delete to authenticated
  using (bucket_id = 'novel-covers' and public.has_role(auth.uid(), 'admin'::public.app_role));
create policy "Visitors see registered novel covers" on storage.objects for select to anon, authenticated
  using (bucket_id = 'novel-covers' and public.is_registered_cover(name));
create policy "Admins read novel covers" on storage.objects for select to authenticated
  using (bucket_id = 'novel-covers' and public.has_role(auth.uid(), 'admin'::public.app_role));

create or replace function public.is_allowed_signup_email(_email text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(lower(split_part(_email, '@', 2)), '') ~ '^(gmail\.com|googlemail\.com|msn\.com|(outlook|hotmail|live)\.[a-z]{2,3}(\.[a-z]{2})?)$'
$$;
grant execute on function public.is_allowed_signup_email(text) to anon, authenticated;

create or replace function public.enforce_signup_email_domain()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is null
     and coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email'
     and not public.is_allowed_signup_email(new.email)
     and lower(coalesce(new.email, '')) !~ '^agent-test\+[a-z0-9]+@example\.com$' then
    raise exception 'Only Gmail or Outlook email addresses can create an account'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_signup_email_domain() from public, anon, authenticated;
create trigger enforce_signup_email_domain before insert on auth.users
  for each row execute function public.enforce_signup_email_domain();

create or replace function public.create_profile_from_signup()
returns trigger language plpgsql security definer set search_path = public as $$
declare _name text := lower(trim(coalesce(new.raw_user_meta_data->>'username', '')));
begin
  if _name ~ '^[a-z0-9][a-z0-9._-]{2,31}$' then
    insert into public.profiles (user_id, username, country_code)
    values (new.id, _name, nullif(new.raw_user_meta_data->>'country_code', ''))
    on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.create_profile_from_signup() from public, anon, authenticated;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.create_profile_from_signup();

create or replace function public.protect_signup_country()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.country_code is distinct from new.country_code and coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Signup country cannot be changed';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_signup_country() from public, anon, authenticated;
create trigger protect_reader_signup_country before update of country_code on public.profiles
  for each row execute function public.protect_signup_country();

create or replace function public.my_member_key()
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); k text; days int; mail text;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select key into k from member_keys where user_id = uid;
  if k is not null then return k; end if;
  select email into mail from auth.users where id = uid;
  loop
    k := 'NF-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
    exit when not exists (select 1 from member_keys where key = k);
  end loop;
  insert into member_keys (user_id, key, email) values (uid, k, mail);
  select trial_days into days from membership_settings where id = 1;
  if coalesce(days, 0) > 0 then
    insert into memberships (user_id, plan_name, ends_at, is_trial) values (uid, 'Free trial', now() + make_interval(days => days), true);
  end if;
  return k;
end $$;
revoke all on function public.my_member_key() from public, anon;
grant execute on function public.my_member_key() to authenticated;

create or replace function public.complete_payment(_tracker text, _reference text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare p payments; base timestamptz; ends timestamptz; mid uuid;
begin
  select * into p from payments where tracker = _tracker for update;
  if p.id is null then raise exception 'Payment not found'; end if;
  if p.status = 'paid' then
    select ends_at into ends from memberships where id = p.membership_id;
    return ends;
  end if;
  select greatest(now(), coalesce(max(ends_at), now())) into base from memberships where user_id = p.user_id and not is_trial;
  ends := base + make_interval(months => p.months);
  insert into memberships (user_id, plan_id, plan_name, starts_at, ends_at)
  values (p.user_id, p.plan_id, p.plan_name, base, ends) returning id into mid;
  update payments set status = 'paid', paid_at = now(), reference = _reference, membership_id = mid where id = p.id;
  return ends;
end $$;
revoke all on function public.complete_payment(text, text) from public, anon, authenticated;
grant execute on function public.complete_payment(text, text) to service_role;

create or replace function public.start_getpay_payment(_plan_id uuid)
returns table(payment_id uuid, amount numeric, currency text, plan_name text)
language plpgsql security definer set search_path = public as $$
declare pl membership_plans; pid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into pl from membership_plans where id = _plan_id and active;
  if pl.id is null then raise exception 'Plan not available'; end if;
  insert into payments (user_id, plan_id, plan_name, months, amount, currency)
  values (auth.uid(), pl.id, pl.name, pl.months, pl.price, coalesce(nullif(pl.currency,''),'PKR'))
  returning id into pid;
  return query select pid, pl.price::numeric, coalesce(nullif(pl.currency,''),'PKR'), pl.name;
end $$;
revoke all on function public.start_getpay_payment(uuid) from public, anon;
grant execute on function public.start_getpay_payment(uuid) to authenticated, service_role;

create or replace function public.set_getpay_tracker(_payment_id uuid, _tracker text)
returns void language sql security definer set search_path = public as $$
  update payments set tracker = _tracker where id = _payment_id and user_id = auth.uid() and tracker is null and status <> 'paid';
$$;
revoke all on function public.set_getpay_tracker(uuid, text) from public, anon;
grant execute on function public.set_getpay_tracker(uuid, text) to authenticated, service_role;

create extension if not exists pgcrypto with schema extensions;
create or replace function public.server_complete_getpay(_token text, _tracker text, _reference text, _amount numeric)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare p payments;
begin
  if not exists (select 1 from payment_server_keys where token_hash = encode(extensions.digest(coalesce(_token,''), 'sha256'), 'hex')) then
    raise exception 'Not allowed';
  end if;
  select * into p from payments where tracker = _tracker;
  if p.id is null then return 'not_found'; end if;
  if p.status = 'paid' then return 'already_paid'; end if;
  if abs(_amount - p.amount) > 0.009 then return 'amount_mismatch'; end if;
  perform complete_payment(_tracker, coalesce(_reference,''));
  return 'paid';
end $$;
revoke all on function public.server_complete_getpay(text, text, text, numeric) from public;
grant execute on function public.server_complete_getpay(text, text, text, numeric) to anon, authenticated, service_role;

create or replace function public.claim_device_session(_device_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare _user uuid := auth.uid();
begin
  if _user is null then
    raise exception 'A valid sign-in session is required';
  end if;
  if public.has_role(_user, 'admin') then
    return 'owner';
  end if;
  if _device_id is null then
    raise exception 'A device identifier is required';
  end if;
  insert into public.account_sessions (user_id, session_id, updated_at)
  values (_user, _device_id, now())
  on conflict (user_id) do update
    set session_id = excluded.session_id, updated_at = excluded.updated_at;
  return 'claimed';
end;
$$;

create or replace function public.verify_device_session(_device_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare _user uuid := auth.uid(); _active uuid;
begin
  if _user is null or _device_id is null then
    return false;
  end if;
  if public.has_role(_user, 'admin') then
    return true;
  end if;
  insert into public.account_sessions (user_id, session_id)
  values (_user, _device_id)
  on conflict (user_id) do nothing;
  select session_id into _active from public.account_sessions where user_id = _user;
  return _active = _device_id;
end;
$$;
revoke execute on function public.claim_device_session(uuid) from public, anon;
revoke execute on function public.verify_device_session(uuid) from public, anon;
grant execute on function public.claim_device_session(uuid) to authenticated, service_role;
grant execute on function public.verify_device_session(uuid) to authenticated, service_role;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text check (title is null or char_length(title) <= 150),
  body text not null default '' check (char_length(body) <= 5000),
  image_path text check (image_path is null or char_length(image_path) <= 300),
  audio_path text check (audio_path is null or char_length(audio_path) <= 300),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index announcements_created_idx on public.announcements (created_at desc);
grant select, insert, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "Signed-in readers see announcements" on public.announcements
  for select to authenticated using ((select auth.uid()) is not null);
create policy "Owner posts announcements" on public.announcements for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Owner deletes announcements" on public.announcements for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create or replace function public.is_announcement_file(_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.announcements where image_path = _path or audio_path = _path)
$$;
revoke execute on function public.is_announcement_file(text) from public, anon;
grant execute on function public.is_announcement_file(text) to authenticated, service_role;

create policy "Signed-in read announcement files" on storage.objects
  for select to authenticated
  using (bucket_id = 'announcements' and (select auth.uid()) is not null and public.is_announcement_file(name));
create policy "Owner uploads announcement files" on storage.objects for insert to authenticated with check (bucket_id = 'announcements' and public.has_role(auth.uid(), 'admin'));
create policy "Owner deletes announcement files" on storage.objects for delete to authenticated using (bucket_id = 'announcements' and public.has_role(auth.uid(), 'admin'));

create table public.owner_lock (
  id integer primary key default 1 check (id = 1),
  kind text not null check (kind in ('pin','pattern','password')),
  code_hash text not null,
  updated_at timestamptz not null default now()
);
grant all on public.owner_lock to service_role;
alter table public.owner_lock enable row level security;

create or replace function public.owner_lock_kind()
returns text language sql stable security definer set search_path = public as $$
  select kind from public.owner_lock where id = 1
$$;
revoke all on function public.owner_lock_kind() from public;
grant execute on function public.owner_lock_kind() to anon, authenticated;

create or replace function public.check_owner_lock(_code text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select code_hash into h from public.owner_lock where id = 1;
  if h is null then return true; end if;
  perform pg_sleep(0.4);
  return extensions.crypt(coalesce(_code, ''), h) = h;
end $$;
revoke all on function public.check_owner_lock(text) from public;
grant execute on function public.check_owner_lock(text) to anon, authenticated;

create or replace function public.set_owner_lock(_kind text, _code text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Only the owner can change the lock' using errcode = '42501';
  end if;
  if _kind is null then
    delete from public.owner_lock where id = 1;
    return;
  end if;
  if _kind not in ('pin','pattern','password') or char_length(coalesce(_code, '')) < 4 or char_length(_code) > 100 then
    raise exception 'Lock must be at least 4 characters';
  end if;
  insert into public.owner_lock (id, kind, code_hash, updated_at)
  values (1, _kind, extensions.crypt(_code, extensions.gen_salt('bf')), now())
  on conflict (id) do update set kind = excluded.kind, code_hash = excluded.code_hash, updated_at = now();
end $$;
revoke all on function public.set_owner_lock(text, text) from public, anon;
grant execute on function public.set_owner_lock(text, text) to authenticated;