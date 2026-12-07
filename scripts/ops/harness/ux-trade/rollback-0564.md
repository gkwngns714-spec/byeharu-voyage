# 0564 rollback (a draft; forward only, owner only)

0564 has no switch: it adds a door no screen calls until Trade's two faces ship, one key (`usual`) to `world.market`, and four keys to a line of the basket's receipt (`net`, `dock_fee`, `trip_net`, `debt_paid`: the sale's own figures, forwarded). Nothing it
does changes play by itself, so a rollback is only needed if the door or the key itself misbehaves.

## Quick: nothing to switch

- The door: a client that does not call `cmd.trade_each` is untouched. If Trade's faces are live and the door must go, revert the
  client first (it falls back to nothing: the faces need the door), then run the full rollback.
- The key: a client reads `usual` as optional (`MarketGood.usual?`); a row without it draws no "% of usual".

## Full: a new migration (prod head + 1)

In one transaction, each hunk checked to occur once in the live body (0564's own loop, with `old` and `new` swapped):

1. Reverse the three hunks. The `new` text of each is in
   `supabase/migrations/20260818000564_a_basket_answers_each_line.sql` (table `hunks_0564`); the pre-images are below.
2. `drop function cmd.trade_each(uuid, jsonb, integer, boolean);`
3. `drop function world.usual_mid(numeric, numeric, numeric, numeric, numeric, integer, numeric, numeric, numeric, numeric);`
   (after 1: `world.market` calls it).
4. Assert: the three hunks gone, each body equal to its pre-0564 text, no other function, grant or knob moved.

Nothing to undo in the data: 0564 creates no table, no knob and no row. What a basket bought or sold through the door are ordinary
`BOUGHT` / `SOLD` events and ledger rows of `cmd.do_buy` / `cmd.do_sell`, and they stay.

## The three pre-images (`old`)

### `public.client_rpc_entry_points()`

```sql
      ('cmd',         'preview_basket',      'uuid, jsonb'),
```

### `world.market(uuid)`

```sql
        'stock', pg.stock, 'stock_target', pg.stock_target,
        'stock_band', round(least(1.0, pg.stock / pg.stock_target) * 6),
```

### `cmd.run_manifest(uuid,jsonb)`

```sql
        'tax', v_r->'tax', 'wages', v_r->'wages');   -- 0315: a merchant's lap books them
```

A client reads the four keys as nullable (`ManifestReceiptLine`): without them the Sell face's bill has no trip profit to show.
