-- 0548 ROLLBACK DRAFT (a WRITE: never run on prod by hand; it becomes the next migration if the door must go). Drops the two functions and
-- reverses the one hunk of public.client_rpc_entry_points. The client's Storage tray then answers its Sell E_NO_SUCH_RPC; Take is untouched.
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
do $r$
declare
  v_def text := replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '');
  c_new constant text := $h$      ('cmd',         'start_fleet_job',       'uuid'),
      -- 0548: what she keeps in a city's Storage is sold at that city's market
      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),$h$;
  c_old constant text := $h$      ('cmd',         'start_fleet_job',       'uuid'),$h$;
begin
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 then
    raise exception 'rollback 0548 refuses: the hunk is not in the live body once';
  end if;
  execute replace(v_def, c_new, c_old);
  drop function cmd.sell_stored(uuid, uuid, numeric, boolean);
  drop function public.storage_sale_for(uuid, uuid, uuid, numeric);
end $r$;
