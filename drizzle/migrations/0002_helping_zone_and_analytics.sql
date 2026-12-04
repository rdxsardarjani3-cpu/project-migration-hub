create or replace function public.helper_find_reader(_email text)
returns table(user_id uuid, email text, username text, country_code text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public, auth
as $$
begin
  if not (public.has_role(auth.uid(), 'helper') or public.has_role(auth.uid(), 'admin')) then
    raise exception 'not allowed';
  end if;
  return query
    select u.id, u.email::text, p.username, p.country_code, u.created_at, u.last_sign_in_at
    from auth.users u left join public.profiles p on p.user_id = u.id
    where lower(u.email) = lower(btrim(coalesce(_email, '')))
    limit 1;
end $$;
revoke all on function public.helper_find_reader(text) from public, anon;
grant execute on function public.helper_find_reader(text) to authenticated;

create or replace function public.helper_set_password(_email text, _new_password text)
returns boolean
language plpgsql volatile security definer set search_path = public, auth, extensions
as $$
declare uid uuid;
begin
  if not (public.has_role(auth.uid(), 'helper') or public.has_role(auth.uid(), 'admin')) then
    raise exception 'not allowed';
  end if;
  if char_length(coalesce(_new_password, '')) < 6 or char_length(_new_password) > 72 then
    raise exception 'password must be 6 to 72 characters';
  end if;
  select id into uid from auth.users where lower(email) = lower(btrim(coalesce(_email, '')));
  if uid is null then return false; end if;
  if exists (select 1 from public.user_roles r where r.user_id = uid and r.role in ('admin', 'helper')) then
    raise exception 'this account cannot be changed here';
  end if;
  update auth.users set encrypted_password = extensions.crypt(_new_password, extensions.gen_salt('bf')), updated_at = now() where id = uid;
  return true;
end $$;
revoke all on function public.helper_set_password(text, text) from public, anon;
grant execute on function public.helper_set_password(text, text) to authenticated;

create or replace function public.get_owner_analytics()
returns jsonb
language plpgsql stable security definer set search_path = public, auth
as $$
declare result jsonb;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'readers', (select count(*) from auth.users),
    'readers_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('day', d::date, 'count', (select count(*) from auth.users u where u.created_at::date = d::date)) order by d)
       from generate_series(current_date - 29, current_date, interval '1 day') d), '[]'),
    'countries', coalesce((select jsonb_agg(x order by (x->>'count')::int desc) from (select jsonb_build_object('code', coalesce(country_code, '??'), 'count', count(*)) x from public.profiles group by country_code) s), '[]'),
    'payments_by_status', coalesce((select jsonb_agg(jsonb_build_object('status', status, 'count', c, 'amount', a)) from (select status, count(*) c, coalesce(sum(amount),0) a from public.payments group by status) s), '[]'),
    'paid_readers', (select count(distinct user_id) from public.payments where status = 'paid'),
    'revenue', (select coalesce(sum(amount),0) from public.payments where status = 'paid'),
    'revenue_30d', (select coalesce(sum(amount),0) from public.payments where status = 'paid' and coalesce(paid_at, created_at) > now() - interval '30 days'),
    'revenue_daily', coalesce((select jsonb_agg(jsonb_build_object('day', d::date, 'amount', (select coalesce(sum(amount),0) from public.payments p where p.status = 'paid' and coalesce(p.paid_at, p.created_at)::date = d::date), 'count', (select count(*) from public.payments p where p.status = 'paid' and coalesce(p.paid_at, p.created_at)::date = d::date)) order by d)
       from generate_series(current_date - 29, current_date, interval '1 day') d), '[]'),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('plan', plan_name, 'count', c, 'amount', a) order by a desc) from (select plan_name, count(*) c, coalesce(sum(amount),0) a from public.payments where status = 'paid' group by plan_name) s), '[]'),
    'recent_payments', coalesce((select jsonb_agg(x) from (select jsonb_build_object('plan', p.plan_name, 'amount', p.amount, 'currency', p.currency, 'status', p.status, 'at', coalesce(p.paid_at, p.created_at), 'reader', coalesce(pr.username, '—')) x from public.payments p left join public.profiles pr on pr.user_id = p.user_id order by p.created_at desc limit 10) s), '[]'),
    'active_members', (select count(distinct user_id) from public.memberships where ends_at > now()),
    'free_members', (select count(*) from public.free_members),
    'top_novels', coalesce((select jsonb_agg(jsonb_build_object('slug', novel_slug, 'views', views, 'pdf_reads', pdf_reads, 'pdf_downloads', pdf_downloads) order by views desc) from (select * from public.novel_stats order by views desc limit 15) s), '[]'),
    'total_listens', (select coalesce(sum(views),0) from public.novel_stats),
    'total_pdf_reads', (select coalesce(sum(pdf_reads),0) from public.novel_stats),
    'total_pdf_downloads', (select coalesce(sum(pdf_downloads),0) from public.novel_stats),
    'reviews', (select count(*) from public.reviews),
    'avg_rating', (select round(avg(rating)::numeric, 2) from public.reviews),
    'ratings', coalesce((select jsonb_agg(jsonb_build_object('stars', s, 'count', (select count(*) from public.reviews r where r.rating = s)) order by s) from generate_series(1,5) s), '[]'),
    'messages', (select count(*) from public.feedback),
    'requests', (select count(*) from public.reader_requests),
    'requests_open', (select count(*) from public.reader_requests where reply is null)
  ) into result;
  return result;
end $$;
revoke all on function public.get_owner_analytics() from public, anon;
grant execute on function public.get_owner_analytics() to authenticated;