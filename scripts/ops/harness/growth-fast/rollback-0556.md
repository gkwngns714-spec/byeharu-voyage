# Rollback draft for 0556 (growth is a fast start)

NOT a migration and NOT run by anything. The owner's, forward only. Owner row 403.

## Quick (owner only; each line stands alone)

The starter fleet, if it was lit and something is wrong. The read answers `{on: false}` and the door refuses at once:

```sql
update public.world_config set value = 'false'::jsonb where key = 'starter_fleet_enabled';
```

The room prices back to the two before 0556. Only while nobody holds three bought FLEET steps (the read `after-check-0556.sql` lists `bought_room`); with two prices a third bought step has no price to stand on:

```sql
update public.world_config set value = '[60000, 1000000]'::jsonb where key = 'fleet_room_prices';
```

The dividend rate back. The next day's coupon (00:37 UTC) is computed at it:

```sql
update public.world_config set value = to_jsonb(0.018) where key = 'works_coupon_day';
```

## Full: as the NEXT migration (prod head + 1), a file that

1. sets the two knobs back as above (guarding on `[20000, 150000, 600000]` and `0.009`, and on no company with three FLEET steps);
2. reverses the one hunk, found once in the live body of `public.client_rpc_entry_points()`: the three lines from
   `-- 0556: the starter fleet: its offer at a harbour and the one buy.` through `('cmd', 'buy_starter_fleet', 'uuid'),`;
3. drops, in this order: `cmd.buy_starter_fleet(uuid)`, `world.starter_fleet(uuid)`,
   `public.starter_fleet_for(uuid, uuid, timestamptz)`, `public.starter_fleet_card(uuid, uuid)`, `public.starter_fleet_on()`;
4. deletes the three knobs: `starter_fleet_enabled`, `starter_fleet_price`, `starter_fleet_class`;
5. drops the column `public.players.starter_fleet_at` (only if no fleet was ever sold, or the owner accepts that a company may buy again if it is relit later);
6. asserts: the hunk gone, the registry body equal to its pre-0556 text, no other function or knob moved;
7. ships with a client that no longer calls the read (`world.starter_fleet`): the published client asks it on the Yard and on HQ.

## What stays, whatever is rolled back

- A room step bought at 20,000, 150,000 or 600,000 stays bought (`public.house_room`): room is never refunded (0354).
- A fleet sold stays hers, with her ship and crew; the 25,000 stays in that city's purse (ledger kind BUILD).
- Coupons already set aside (`city_shares.accrued`) and an hourly pay-out in progress are paid as they stand; only the next day's coupon reads the rate.
- Nothing in the data needs undoing: 0556 writes no row of its own beside its knobs and its News row.
