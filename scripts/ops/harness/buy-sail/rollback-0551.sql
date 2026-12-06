-- 0551 ROLLBACK DRAFT (a WRITE: never run on prod by hand; it becomes the next migration if the change must go). Reverses the one hunk of
-- cmd.issue_lines: the run (cmd.advance) goes back outside the plan's sub-transaction, and a Buy & sell whose SAIL is refused keeps its
-- cargo again (the play test's fault). The client needs nothing: it reads a refused line either way (refusalOfIssued, or the door's refusal).
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
do $r$
declare
  v_def text := replace(pg_get_functiondef('cmd.issue_lines(uuid,jsonb,integer)'::regprocedure), E'\r', '');
  c_new constant text := $h$
    -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
    update public.orders set plan_id = v_ids[1] where id = any(v_ids);

    -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
    -- 0551 (owner row 402): INSIDE THE PLAN'S SUB-TRANSACTION. A line of this plan refused as it ran, after a BUY of this plan had run in
    -- this call (Buy & sell at the quay: the cargo bought, then the SAIL refused, Crew 7 / 8): the plan is refused WHOLE with that line's
    -- own refusal, and everything it did is taken back with its lines (the cargo, the coin, the market's move). Nothing was bought.
    perform cmd.advance(p_fleet);
    select jsonb_build_object('error_code', o.error_code, 'error_message', o.error_message, 'figures', o.error_figures,
                              'line', array_position(v_ids, o.id))
      into v_fail
      from public.orders o
     where o.id = any(v_ids) and o.status = 'failed'
       and exists (select 1 from public.orders b where b.id = any(v_ids) and b.verb = 'BUY' and b.status = 'done' and b.seq < o.seq)
     order by o.seq limit 1;
    if v_fail is not null then
      raise exception using errcode = 'ZQ551', message = 'a plan that bought could not go on';
    end if;
  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  when sqlstate 'ZQ551' then
    return v_fail || jsonb_build_object('ok', false,
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;
$h$;
  c_old constant text := $h$  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;

  -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
  update public.orders set plan_id = v_ids[1] where id = any(v_ids);

  -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
  perform cmd.advance(p_fleet);
$h$;
begin
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 then
    raise exception 'rollback 0551 refuses: the hunk is not in the live body once';
  end if;
  execute replace(v_def, c_new, c_old);
end $r$;
