# 0572 rollback (the week's price list)

Quick (the owner's switch): `update public.world_config set value = 'false'::jsonb where key = 'week_prices_enabled';`
Within a minute the drift job's next run (`public.week_turn`) takes the list down: `port_goods.list_mid` is null everywhere and the open
`price_weeks` row is ended. Every price is the live market again; nothing was minted or moved by the list itself.

Check: `scripts/ops/harness/week-prices/after-check.sql` reads `on` false, `listed` 0, no open week.

Forward (only if a reader must lose the list for good): a new migration reverses 0572's hunks (each reverses to its pre-image; the file's
self-assert proves it) and drops `public.week_turn`, `world.week_prices`, `public.price_weeks` and the column.
