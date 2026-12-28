create or replace function techlab_private.validate_component_stock() returns trigger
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
  -- A receipt becomes either one ordinary item or the sum of its split lines.
  -- Editing a definition never rewrites an earlier allocation.
  if tg_op='UPDATE' and exists (
    select from jsonb_each(old.payload#>'{lab,stock,splits}') x(id,b)
    where stock->'splits'->id is distinct from b
       or stock->'receipts'->id is distinct from old.payload->'lab'->'stock'->'receipts'->id
  ) then raise exception 'Rozliczone przyjęcie zestawu jest niezmienne'; end if;
  if exists (
    select from jsonb_each(stock->'splits') x(id,b)
    cross join lateral (select stock->'receipts'->id r) receipt
    cross join lateral (
      select sum((part->>'qty')::numeric) qty,
             sum((part->>'qty')::numeric*(part->>'cost')::numeric) amount,
             bool_and(coalesce(length(part->>'key')>0 and (part->>'key')<>(r->>'key')
               and (part->>'qty') ~ '^[1-9][0-9]*$'
               and jsonb_typeof(part->'qty')='number' and jsonb_typeof(part->'cost')='number'
               and (part->>'cost')::numeric>=0,false)) valid
      from jsonb_array_elements(b->'rows') part
    ) lines
    where (jsonb_typeof(stock->'kits'->id)='object' and jsonb_typeof(r)='object'
      and new.payload->'received'->id='true'::jsonb and new.payload->'done'->id='true'::jsonb
      and lines.valid and (b->>'packs') ~ '^[1-9][0-9]*$' and (b->>'count') ~ '^[1-9][0-9]*$'
      and (r->>'packs' is null or r->>'packs'=b->>'packs')
      and lines.qty=(b->>'count')::numeric*(b->>'packs')::numeric
      and round(lines.amount,2)=round((r->>'qty')::numeric*(r->>'cost')::numeric,2)
    ) is not true
  ) then raise exception 'Niezgodne przyjęcie zestawu'; end if;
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
        where stock->'kits'->id is null and (
          (new.payload->'received'->>id='true' and new.payload->'done'->>id='true')
          or (jsonb_typeof(new.payload->'purchaseParts'->id)='array'
              and (r->>'packs')::numeric > 0
              and (r->>'packs')::numeric = (
                select coalesce(sum((part->>'packs')::numeric),0)
                from jsonb_array_elements(new.payload->'purchaseParts'->id) part
                where part->'received'='true'::jsonb
              ))
        )
      union all
      select part->>'key',(part->>'qty')::numeric
        from jsonb_each(stock->'splits') x(id,b) cross join lateral jsonb_array_elements(b->'rows') part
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
