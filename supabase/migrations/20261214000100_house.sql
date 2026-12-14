create table house(id int primary key check(id=1),state jsonb not null);
insert into house values(1,'{"counts":[0,0,0],"limit":20,"round":"","owner":-1,"done":[],"history":[],"version":0}');
create table requests(id uuid primary key);
create table devices(endpoint text primary key, sub jsonb not null, vi boolean not null);
create table deliveries(tag text,endpoint text references devices on delete cascade,attempts int default 0,due timestamptz default now(),primary key(tag,endpoint));
alter table house enable row level security;
alter table devices enable row level security;
alter table requests enable row level security;
alter table deliveries enable row level security;
create policy family on house for select to authenticated using ((auth.jwt()->'app_metadata'->>'member') in ('0','1','2','3'));
grant select on house to authenticated;
grant all on house,devices,requests,deliveries to service_role;
alter publication supabase_realtime add table house;
create function commit_action(req uuid, next_state jsonb) returns jsonb language plpgsql as $$
declare old_state jsonb;
begin
 select state into old_state from house where id=1 for update;
 if exists(select from requests where id=req) then return old_state; end if;
 if (old_state->>'version')::int+1<>(next_state->>'version')::int then return null; end if;
 insert into requests values(req);
 update house set state=next_state where id=1;
 if old_state->>'round'<>next_state->>'round' then
  delete from deliveries;
  if next_state->>'round'<>'' then
   insert into deliveries(tag,endpoint) select next_state->>'round',endpoint from devices;
  end if;
 end if;
 return next_state;
end $$;
create function lease_alerts() returns table(tag text,sub jsonb,vi boolean) language sql as $$
 with jobs as (update deliveries d set attempts=attempts+1,due=now()+interval '1 minute'*power(2,attempts)
 where due<=now() and attempts<5 returning d.tag,d.endpoint)
 select j.tag,v.sub,v.vi from jobs j join devices v using(endpoint);
$$;
revoke execute on function commit_action,lease_alerts from public,anon,authenticated;
grant execute on function commit_action,lease_alerts to service_role;
