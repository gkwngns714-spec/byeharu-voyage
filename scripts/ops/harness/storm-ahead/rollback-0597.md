# 0597 rollback (forward only, owner only)

## Quick: the switch (whole, for a player)

```sql
update public.world_config set value = 'false'::jsonb where key = 'sea_choices_enabled';
```

No storm is set at a departure, the Send sheet's read is `{"on": false}` (the storm line is not drawn), the door refuses, and an open
storm is not settled at its arrival: it lapses at her next departure, with no coin moved. Coin already taken or owed (`public.sea_dues`) is still told and paid by her next sales.

The client alone: `seaOrders: false` in `src/app/launchList.ts` hides the Send line and the fleet row's strip and asks nothing. The
server would still set and settle storms by her standing answer (Shelter when none is kept), so use it together with the switch.

## The knobs alone (storms stay, at the old size and odds of meeting one)

```sql
update public.world_config set value = to_jsonb(600)   where key = 'sea_choices_trip_min_s';   -- 0597 set it to 0
update public.world_config set value = to_jsonb(0.25)  where key = 'sea_choices_appear_at';
update public.world_config set value = to_jsonb(0.35)  where key = 'sea_choices_chance';
update public.world_config set value = to_jsonb(0.10)  where key = 'sea_choices_stake_pct';
update public.world_config set value = to_jsonb(20000) where key = 'sea_choices_stake_max';
```

A softer step first, if storms bite too hard: `sea_choices_chance` 0.15 to 0.08, or `sea_choices_stake_pct` 0.20 to 0.12. Both are
read at the next departure; an open storm keeps the options it was set with.

`sea_choices_storm_only` false brings the wreck and the strange sail back as 0486 drew them (not advised: Dive pays with nothing risked).
`sea_choices_after_sales` 0 lets a company meet a storm from her first trip.

## Full: a new migration (prod head + 1)

In one transaction, each hunk checked to occur once (the file's own loop, with `old` and `new` swapped):

1. Reverse the twenty-one hunks. The pre-image of each is the `old` text in `scripts/ops/harness/storm-ahead/before-0597.sql`; the `new`
   text is in `supabase/migrations/20260818000597_storm_ahead.sql`.
2. `drop function world.sea_orders(uuid, bigint, text, text);` and create `world.sea_orders(uuid, bigint, numeric)` again with 0554's body
   (`supabase/migrations/20260818000554_the_sea_is_answered_before_she_sails.sql`, section 3) and its grants.
3. `drop function public.storm_ready(uuid), public.storm_level(uuid, uuid), public.storm_origin(uuid), public.sea_dues_collect(uuid, uuid, bigint);`
4. The five knobs back (above); `delete from public.world_config where key in ('sea_choices_storm_only', 'sea_choices_after_sales');`
5. `drop table public.sea_dues;` (coin taken or owed there is then told and paid by no sale: read `dues` in the after-check first).
6. The client first: `seaOrders: false`, or its read is refused and the line draws nothing (as while dark).
