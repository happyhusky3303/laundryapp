create table family_phones (
 member int primary key check(member between 0 and 3),
 uid uuid unique references auth.users(id) on delete cascade,
 digest bytea unique,
 expires timestamptz
);
alter table family_phones enable row level security;
revoke all on family_phones from public,anon,authenticated;
grant select(member,uid) on family_phones to authenticated;
grant select on family_phones to service_role;
create policy own_phone on family_phones for select to authenticated using(uid=auth.uid());
drop policy family on house;
create policy paired on house for select to authenticated using(exists(select 1 from family_phones where uid=auth.uid()));
alter table devices add column uid uuid references family_phones(uid) on delete cascade;
delete from devices where uid is null;
alter table devices alter column uid set not null;

create function issue_phone(slot int) returns text language plpgsql set search_path=public as $$
declare code text:=left(replace(gen_random_uuid()::text,'-',''),12);
begin
 delete from family_phones where member=slot;
 insert into family_phones(member,digest,expires) values(slot,sha256(convert_to(code,'UTF8')),now()+interval '24 hours');
 return code;
end $$;
revoke execute on function issue_phone(int) from public,anon,authenticated;

create function pair_phone(code text) returns int language plpgsql security definer set search_path='' as $$
declare slot int;
begin
 if auth.uid() is null then return null; end if;
 select member into slot from public.family_phones where uid=auth.uid();
 if found then return slot; end if;
 update public.family_phones set uid=auth.uid(),digest=null,expires=null
 where digest=sha256(convert_to(lower(code),'UTF8')) and expires>now() and uid is null
 returning member into slot;
 return slot;
end $$;
revoke execute on function pair_phone(text) from public,anon;
grant execute on function pair_phone(text) to authenticated;
