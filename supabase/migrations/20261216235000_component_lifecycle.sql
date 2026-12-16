-- Existing snapshots remain unchanged. The client's conditional PATCH and this
-- trigger validate one revision containing both project and stock changes.
create function techlab_private.validate_component_stock() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  stock jsonb := new.payload #> '{lab,stock}';
  movements jsonb := coalesce(stock->'moves','[]');
begin
  if tg_op='UPDATE' then
    if new.revision <> old.revision+1 then
      raise exception 'Konflikt rewizji TECH LAB';
    end if;
    if stock is not distinct from (old.payload #> '{lab,stock}')
       and new.payload->'received' is not distinct from old.payload->'received'
       and new.payload->'done' is not distinct from old.payload->'done'
       and new.payload#>'{lab,records,projects}' is not distinct from old.payload#>'{lab,records,projects}'
    then return new; end if;
  end if;
  if movements='[]' then return new; end if;
  if exists (
    with moves as (
      select m->>'key' k,m->>'project' pid,m->>'type' op,
             (m->>'qty')::numeric q,m->>'id' mid,i
      from jsonb_array_elements(movements) with ordinality as x(m,i)
    ), ledger as (
      select *,
        sum(case op when 'reserve' then q when 'release' then -q else 0 end) over hist reserved,
        sum(case when op='use' then q when op in ('return','consumed','lost','damaged') then -q else 0 end) over hist issued
      from moves window hist as (partition by k,pid order by i)
    ), balances as (
      select r->>'key' k,(r->>'qty')::numeric delta from jsonb_each(stock->'manual') a(id,r)
      union all
      select r->>'key',(r->>'qty')::numeric from jsonb_each(stock->'receipts') a(id,r)
        where new.payload->'received'->>id='true' and new.payload->'done'->>id='true'
      union all
      select k,case when op in ('reserve','use') then -q when op in ('return','release') then q else 0 end from moves
    )
    select 1 from ledger where k is null or pid is null or op is null or q is null or q<=0 or q::text in ('NaN','Infinity')
      or op not in ('reserve','use','return','release','consumed','lost','damaged')
      or issued<0 or reserved<0
      or (pid not like '@%' and not exists (
        select from jsonb_array_elements(new.payload#>'{lab,records,projects}') p where p->>'id'=pid))
    union all select 1 from moves where mid is not null group by mid having count(*)>1
    union all select 1 from balances group by k having sum(delta)<0
  ) then raise exception 'Nieprawidłowy ruch lub niewystarczający stan magazynowy'; end if;
  return new;
end $$;
revoke all on function techlab_private.validate_component_stock() from public, anon, authenticated;
create trigger validate_component_stock before insert or update on public.tech_lab_state
for each row execute function techlab_private.validate_component_stock();
