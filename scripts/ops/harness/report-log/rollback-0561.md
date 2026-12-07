# 0561 rollback (a draft; forward only, owner only)

0561 adds one read, `world.report_log(timestamptz, int)`, and one line in the client registry. It writes nothing and changes no other body, so there is no data to restore.

## Order

1. **The client first.** The Report asks `world.report_log`; with the read gone it says "Could not read the log." and nothing else on HQ changes. To bring the old Report back, revert the client commit of this PR (the statistics moved to Stats > Me and stay there either way).
2. **A new migration (prod head + 1)**, in one transaction:

```sql
-- the registry: the one hunk reversed (checked to occur once, as 0561's own block checks it)
do $r$
declare
  v_def text := replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '');
  c_new constant text := $h$      ('world',       'money_feed',            'timestamptz, int'),
      -- 0561 (owner row 405): the voyage log, the Report's one read: her fleets' last stops with what was bought and sold at each.
      ('world',       'report_log',            'timestamptz, int'),$h$;
  c_old constant text := $h$      ('world',       'money_feed',            'timestamptz, int'),$h$;
begin
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 then
    raise exception 'rollback 0561: the hunk is not in the registry once';
  end if;
  execute replace(v_def, c_new, c_old);
end
$r$;

drop function world.report_log(timestamptz, int);
```

## Checks after

- `select to_regprocedure('world.report_log(timestamp with time zone,integer)') is null;` is true.
- `select count(*) from public.client_rpc_entry_points() e where e.function_name = 'report_log';` is 0.
- `tests/rpc.surface.spec.ts` pins `worldReportLog`: take the pin and the catalog entry out with the client revert.

## What is not rolled back

Nothing was written: no table, no row, no knob, no index, no cron job.
