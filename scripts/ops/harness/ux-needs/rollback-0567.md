# 0567 rollback (a draft; forward only, owner only)

0567 adds one read (`world.needs_me()`) and one row in `public.client_rpc_entry_points`. It has no switch, no knob, no table and no cron
job, it writes nothing, and it changes no existing function's behaviour. Nothing needs undoing in the data.

## When

Only if the read must go (a fault in it, or a cost the measurement did not show: `after-check-0567.sql` `asked`, the beat). The quick
stop needs no migration: the client asks the read from one file (`src/live/useNeeds.ts`), so a client without that ask draws no badge
and no "Needs you" lines, and nothing else changes.

## The rollback: a new migration (prod head + 1)

In one transaction:

1. Reverse the one hunk of `public.client_rpc_entry_points()` (check it occurs once first, with the migration's own loop, `old` and `new`
   swapped). The `new` text to find:

```sql
      ('world',       'away_report',           ''),
      -- 0567: what needs her now, one item each (a read; the tab badges and the While away card)
      ('world',       'needs_me',              ''),
```

   The `old` text to put back:

```sql
      ('world',       'away_report',           ''),
```

2. `drop function world.needs_me();`

## The client

A client that calls the dropped function is answered `E_NO_SUCH_RPC`: its badges and its "Needs you" lines are not drawn, and the While
away card keeps its other lines. Nothing else reads it.

## After

Run `scripts/ops/harness/ux-needs/before-0567.sql`: `here` false and `hunk` 1 again.
