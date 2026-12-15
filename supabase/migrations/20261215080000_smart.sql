create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.tl_prices(
 user_id uuid references auth.users on delete cascade, product text, shop text, url text,
 attempted timestamptz not null default now(), success timestamptz, status text, reason text,
 confirmed text, gross numeric, net numeric, eta text, currency text default 'PLN',
 primary key(user_id,product)
);
create table public.tl_changes (like public.tl_prices including defaults);
alter table public.tl_changes add foreign key(user_id) references auth.users on delete cascade;
create index on public.tl_changes(user_id,product,attempted desc);
create table tech_lab_private.tl_runs(
 user_id uuid primary key references auth.users on delete cascade, started timestamptz, finished timestamptz,
 target text, nonce uuid, lease timestamptz, tries int, last_full timestamptz, claimed boolean
);
revoke all on tech_lab_private.tl_runs from public,anon,authenticated;
alter table public.tl_prices enable row level security;
alter table public.tl_changes enable row level security;
revoke all on public.tl_prices,public.tl_changes from public,anon,authenticated;
grant select on public.tl_prices,public.tl_changes to authenticated;
create policy own on public.tl_prices for select to authenticated using(user_id=(select auth.uid()) and (select tech_lab_private.is_active()) and (select auth.jwt()->'app_metadata'->>'tech_lab_access')='true');
create policy own on public.tl_changes for select to authenticated using(user_id=(select auth.uid()) and (select tech_lab_private.is_active()) and (select auth.jwt()->'app_metadata'->>'tech_lab_access')='true');

create function tech_lab_private.tl_dispatch() returns void language plpgsql security definer set search_path='' as $$
declare r record;
begin
 for r in update tech_lab_private.tl_runs set nonce=gen_random_uuid(),lease=now()+interval '155 seconds',tries=tries+1,claimed=false
 where finished is null and lease<=now() and tries<6 returning nonce loop
 perform net.http_post(url:='https://dssbzdmpueshlrczqpgn.supabase.co/functions/v1/smart-shopping',
 body:=jsonb_build_object('ticket',r.nonce),timeout_milliseconds:=140000);
 end loop;
 update tech_lab_private.tl_runs set finished=now(),nonce=null where finished is null and tries>=6 and lease<=now();
end $$;

create function tech_lab_private.tl_start(u uuid,t text,automatic boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 insert into tech_lab_private.tl_runs as j(user_id,started,target,lease,tries,last_full)
 values(u,now(),t,now(),0,case when t is null then now() end)
 on conflict(user_id) do update set started=now(),target=t,lease=now(),tries=0,finished=null,
 last_full=case when t is null then now() else j.last_full end
 where j.finished is not null and (automatic or (j.started<now()-interval '1 minute' and
 (t is not null or j.last_full is null or j.last_full<now()-interval '30 minutes')));
 if not found then return false; end if;
 perform tech_lab_private.tl_dispatch();
 return true;
end $$;

create function public.tl_check(product_id text default null) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not tech_lab_private.is_active() or not exists(select from auth.users where id=auth.uid() and raw_app_meta_data->>'tech_lab_access'='true' and raw_app_meta_data->>'tech_lab_role'='owner') or length(product_id)>128 then raise exception 'forbidden'; end if;
 return tech_lab_private.tl_start(auth.uid(),product_id,false);
end $$;

create function public.tl_claim(ticket uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r tech_lab_private.tl_runs;
begin
 update tech_lab_private.tl_runs set claimed=true where nonce=ticket and lease>now() and not claimed returning * into r;
 if not found then return null; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',d->>'id','url',left(coalesce(d->>'url',''),1500),'shop',left(d->>'shop',80),'vat',d->>'vat'))
 from (select x||coalesce(payload->'edits'->(x->>'id'),'{}') d,payload
 from public.tech_lab_state s join auth.users a on a.id=s.user_id cross join public.tech_lab_catalog c
 cross join lateral jsonb_array_elements(c.items||coalesce(payload->'added','[]')) x
 where s.user_id=r.user_id and c.id=1 and a.raw_app_meta_data->>'tech_lab_access'='true') z
 where (r.target is null or r.target=d->>'id') and length(d->>'id') between 1 and 128
 and not exists(select from unnest(array['done','received','deleted']) k where payload->k->>(d->>'id')='true')
 and not exists(select from public.tl_prices p where p.user_id=r.user_id and p.product=d->>'id' and p.attempted>=r.started)),'[]');
end $$;

create function public.tl_record(ticket uuid, measurements jsonb, complete boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid; m jsonb; p public.tl_prices; oldrow public.tl_prices;
begin
 select user_id into strict u from tech_lab_private.tl_runs where nonce=ticket and claimed and lease>now() for update;
 for m in select * from jsonb_array_elements(measurements) loop
 select * into oldrow from public.tl_prices where user_id=u and product=m->>'id';
 p:=oldrow;
 p.user_id:=u; p.product:=m->>'id'; p.shop:=m->>'shop'; p.url:=m->>'url'; p.attempted:=now(); p.currency:='PLN';
 p.status:=m->>'status'; p.reason:=m->>'reason';
 if p.url is distinct from oldrow.url or p.shop is distinct from oldrow.shop then
 p.success:=null; p.gross:=null; p.net:=null; p.confirmed:=null; p.eta:=null;
 end if;
 if p.status in ('in','low','out','soon') then
 p.confirmed:=p.status; p.success:=now(); p.gross:=(m->>'gross')::numeric; p.net:=(m->>'net')::numeric; p.eta:=m->>'eta';
 end if;
 insert into public.tl_prices select p.* on conflict(user_id,product) do update set
 (shop,url,attempted,success,status,reason,confirmed,gross,net,eta)=(p.shop,p.url,p.attempted,p.success,p.status,p.reason,p.confirmed,p.gross,p.net,p.eta);
 if (p.url,p.shop,p.status,p.gross,p.net,p.eta,p.reason) is distinct from (oldrow.url,oldrow.shop,oldrow.status,oldrow.gross,oldrow.net,oldrow.eta,oldrow.reason) then
 insert into public.tl_changes select p.*;
 end if;
 end loop;
 if complete then update tech_lab_private.tl_runs set finished=now(),nonce=null where user_id=u; end if;
end $$;
create function tech_lab_private.tl_daily() returns void language plpgsql security definer set search_path='' as $$
begin
 if extract(hour from now() at time zone 'Europe/Warsaw')=7 then
 perform tech_lab_private.tl_start(s.user_id,null,true) from public.tech_lab_state s join auth.users a on a.id=s.user_id where a.raw_app_meta_data->>'tech_lab_access'='true';
 delete from public.tl_changes where status='error' and attempted<now()-interval '30 days';
 end if;
end $$;
revoke all on function tech_lab_private.tl_start(uuid,text,boolean),tech_lab_private.tl_daily(),tech_lab_private.tl_dispatch(),public.tl_claim(uuid),public.tl_record(uuid,jsonb,boolean),public.tl_check(text) from public,anon,authenticated;
grant execute on function public.tl_check(text) to authenticated;
grant execute on function public.tl_claim(uuid),public.tl_record(uuid,jsonb,boolean) to service_role;
