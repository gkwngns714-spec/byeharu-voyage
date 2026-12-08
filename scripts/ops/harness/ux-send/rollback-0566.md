# 0566 rollback (a draft; forward only, owner only)

0566 has no switch: it adds one door (`cmd.make_ready`) and one read (`world.course_risk`), and two rows to
`public.client_rpc_entry_points`. It changes no existing function but that list, no price, no knob and no row. The three verbs
(`cmd.do_hire`, `cmd.do_provision`, `cmd.do_repair`) and HQ's three folds work as before.

## Quick: nothing to switch

- The door: only the Send sheet's and Fleets' Make ready call it. If it misbehaves, revert the client (the screens fall back to the
  three folds at HQ, which never left), then run the full rollback.
- The read: the Send sheet's Danger line reads it; without an answer the line is not drawn.

## Full: a new migration (prod head + 1)

In one transaction, the hunk checked to occur once in the live body (0566's own loop, with `old` and `new` swapped):

1. Reverse the hunk of `public.client_rpc_entry_points()`. Its `new` text is in
   `supabase/migrations/20260818000566_one_press_makes_her_ready.sql` (table `hunks_0566`); the pre-image is below.
2. `drop function cmd.make_ready(uuid, text[], boolean);`
3. `drop function world.course_risk(text[]);`
4. Assert: the hunk gone, the body equal to its pre-0566 text, no other function, grant or knob moved.

Nothing to undo in the data: 0566 creates no table, no knob and no row. What a press paid through the door are ordinary `HIRED`,
`PROVISIONED` and `REPAIRING` events and their ledger rows, written by the three verbs, and they stay.

## The pre-image (`old`)

### `public.client_rpc_entry_points()`

```sql
      ('world',       'trip_cost',             'uuid, jsonb'),
```
