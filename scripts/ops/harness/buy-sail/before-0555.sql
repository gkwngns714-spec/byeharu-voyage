-- 0555 BEFORE (read only; one statement): the hunk's OLD text is in the live body of cmd.issue_lines once, nothing of 0555 is there, the
-- probe's company name is free, and what the file's probe leans on where a new house founds is so (Lisbon sells goods; a harbour near it to sail to:
-- Setubal, Cadiz, Porto or Faro). The head must be 20260818000554 when 0555 is deployed (0552-0554 before it).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/buy-sail/before-0555.sql
-- Expected: hunk 1; handler 1 (the hunk's two parts, each once); here 0; name_free true; lisbon_goods > 0; near_harbour true; door true; beat_ms under 2000.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunk', (select (length(d) - length(replace(d, $t$
  -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
  update public.orders set plan_id = v_ids[1] where id = any(v_ids);

  -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
  perform cmd.advance(p_fleet);
$t$, ''))) / length($t$
  -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
  update public.orders set plan_id = v_ids[1] where id = any(v_ids);

  -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
  perform cmd.advance(p_fleet);
$t$) from (select replace(pg_get_functiondef('cmd.issue_lines(uuid,jsonb,integer)'::regprocedure), E'\r', '') d) q),
  'handler', (select (length(d) - length(replace(d, $t$  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;
$t$, ''))) / length($t$  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;
$t$) from (select replace(pg_get_functiondef('cmd.issue_lines(uuid,jsonb,integer)'::regprocedure), E'\r', '') d) q),
  'here', (select count(*) from pg_proc p where p.oid = 'cmd.issue_lines(uuid,jsonb,integer)'::regprocedure and p.prosrc like '%ZQ555%'),
  'name_free', not exists (select 1 from public.players p where p.company_name = 'Casa Compra 0555'),
  'lisbon_goods', (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'near_harbour', exists (select 1 from public.ports p where p.kind = 'HARBOUR' and p.code in ('SET', 'CAD', 'OPO', 'FAO')),
  'door', has_function_privilege('authenticated', 'cmd.issue_lines(uuid,jsonb,integer)', 'execute')
          and not has_function_privilege('anon', 'cmd.issue_lines(uuid,jsonb,integer)', 'execute'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
