-- 0576 THE WEEK TELLS ITS NEWS: prod read-only checks, one statement. Run BEFORE the PR merges (the function is not there yet: expect
-- week_news null) and at +1 / +30 min after deploy. Reads tables only (no volatile function): the standing list, its news ids and the
-- WEEK_PRICE rows they name, with each line's figures against the two lists (the old list is not kept, so the check is the line's own
-- before/after/pct agreeing and `after` equal to the row's list_mid now).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head,
       (select p.provolatile from pg_proc p where p.oid = to_regprocedure('world.week_news()')) as week_news_volatility,
       (select jsonb_build_object('week', w.week_start, 'ended', w.ended_at, 'news', w.news) from public.price_weeks w
         where w.ended_at is null order by w.week_start desc limit 1) as standing,
       (select jsonb_agg(jsonb_build_object('id', n.id, 'key', n.key, 'words', n.detail -> 'words', 'before', n.detail -> 'before',
                                            'after', n.detail -> 'after', 'pct', n.detail -> 'pct',
                                            'list_mid_now', (select round(pg.list_mid, 2) from public.port_goods pg where pg.port_id = n.port_id and pg.good_id = n.good_id))
                         order by n.id)
          from public.world_news n where n.kind = 'WEEK_PRICE' and n.at > now() - interval '8 days') as lines;
rollback;
