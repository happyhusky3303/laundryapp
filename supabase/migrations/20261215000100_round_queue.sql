create or replace function commit_action(req uuid, next_state jsonb) returns jsonb language plpgsql as $$
declare old_state jsonb;
begin
 select state into old_state from house where id=1 for update;
 if exists(select from requests where id=req) then return old_state; end if;
 if (old_state->>'version')::int+1<>(next_state->>'version')::int then return null; end if;
 insert into requests values(req);
 update house set state=next_state where id=1;
 if old_state->>'round'<>next_state->>'round' then
  delete from deliveries where tag = (old_state->>'round');
  if next_state->>'round'<>'' then
   insert into deliveries(tag,endpoint) select next_state->>'round',endpoint from devices;
  end if;
 end if;
 return next_state;
end $$;

