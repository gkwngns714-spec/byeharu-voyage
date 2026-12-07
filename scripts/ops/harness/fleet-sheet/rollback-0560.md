# 0560 rollback (a draft; forward only, owner only)

0560 adds one read, `world.fleet_hold(uuid)`, and one line in the register (`public.client_rpc_entry_points()`). It writes nothing,
has no switch and changes no play, so there is nothing to turn off quickly; a rollback is a new migration.

## The client first? No

A refused `world.fleet_hold` draws her cargo with its units and what she paid a unit, and no sale (as before 0560). The client needs no
change before or after.

## A new migration (prod head + 1), in one transaction

1. Reverse the one hunk of `public.client_rpc_entry_points()`: read its live body (`pg_get_functiondef`, `\r` removed), check the `new`
   text below occurs once, replace it with the `old` text, `execute` it, and check the grants, volatility, definer, search path and
   owner did not move (the file's own loop, with `old` and `new` swapped).
2. `drop function world.fleet_hold(uuid);`
3. Assert: `to_regprocedure('world.fleet_hold(uuid)') is null`, no row of the register names it, `public.client_write_grants()` is empty.

## The pre-image (`old`)

```sql
      ('world',       'best_sales',            'uuid, uuid'),
```

## The image (`new`)

```sql
      ('world',       'best_sales',            'uuid, uuid'),
      -- 0560: her fleet's hold and what it sells for where it is bound (her sheet on HQ, asked once when it opens)
      ('world',       'fleet_hold',            'uuid'),
```
