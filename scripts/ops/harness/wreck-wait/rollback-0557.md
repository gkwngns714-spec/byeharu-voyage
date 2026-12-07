# 0557 rollback (a draft; forward only, owner only)

There is no switch. The rollback is a new migration (prod head + 1) that reverses the one hunk of `public.fleet_job_open(uuid,jsonb)`:
read the live body (`replace(pg_get_functiondef(...), E'\r', '')`), check the `new` text occurs once, replace it with the `old` text,
execute. The file's own step 3 with `c_old` and `c_new` swapped; both texts are in
`supabase/migrations/20260818000557_a_run_refused_for_her_fitness_waits.sql`.

After it: a job whose run the door refuses because she cannot sail (her flagship or a man lost between the plan and its open) is
STOPPED on the sail's code again instead of waiting. Nothing is bought either way (0555). A stopped job still goes on by itself once
she is mended (`public.fleet_jobs_due`). Jobs already waiting keep their wait and are asked again as 0500 asks them.

The client needs no change: it reads a wait or a stop from `world.workers` as before.

## The pre-image (`old`)

```sql
  if v_r->>'error_code' = 'E_STALE' then
    return 0;
  end if;
  update public.fleet_jobs
     set paused_reason = coalesce(v_r->>'error_code', 'E_REFUSED'),
```
