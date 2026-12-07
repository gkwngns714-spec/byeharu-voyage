# 0562 rollback (a draft; forward only, owner only)

0562 adds a read (`world.cargo()`), a door (`cmd.move_cargo(uuid, uuid, uuid, numeric)`), its server-only body
(`public.cargo_move_for(uuid, uuid, uuid, uuid, numeric)`) and two rows in `public.client_rpc_entry_points`. It has no switch, no knob,
no table and no cron job, and it changes no existing function's behaviour. Nothing needs undoing in the data: a move already made is
cargo in another hold of the same company, with its cost, and stays valid.

## When

Only if the read or the door must go (a fault in either). Until the Cargo tab lands no face calls them, so there is no hurry: nothing in
play changes with them live.

## The rollback: a new migration (prod head + 1)

In one transaction:

1. Reverse the one hunk of `public.client_rpc_entry_points()` (check it occurs once first, with the migration's own loop, `old` and `new`
   swapped). The `new` text to find:

```sql
      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),
      -- 0562: everything she holds with its worth (a read), and cargo between two of her fleets in one port
      ('world',       'cargo',                 ''),
      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),
```

   The `old` text to put back:

```sql
      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),
```

2. `drop function cmd.move_cargo(uuid, uuid, uuid, numeric);`
3. `drop function public.cargo_move_for(uuid, uuid, uuid, uuid, numeric);`
4. `drop function world.cargo();`

## The client

A client that calls a dropped function is answered `E_NO_SUCH_RPC` and says so. If the Cargo tab is live by then, take the tab out (or
merge its removal) before the rollback is pushed. `CARGO_MOVED` events already written stay in `events` (append-only; no face lists them).

## After

Run `scripts/ops/harness/ux-cargo/before-0562.sql`: `here` false and `hunk` 1 again.
