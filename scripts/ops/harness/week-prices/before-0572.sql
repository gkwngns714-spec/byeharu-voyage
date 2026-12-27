-- 0572's selections, read-only on prod BEFORE the deploy (one statement): Lisbon, its probe good (offered, 400+ in stock), the rows a turn
-- lists, the recorded pairs the news reads, no WEEK_PRICE kind yet, and the functions it hunks are the ones it was written against
-- (their md5 is printed for the record; the file's own hunk check is the gate). Every function called is stable.
begin transaction read only;
set local statement_timeout = '15s';
select (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR') as lisbon,
       (select g.code || ' ' || pg.stock from public.port_goods pg join public.goods g on g.id = pg.good_id
         where pg.port_id = (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')
           and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 400
         order by pg.stock desc, pg.good_id limit 1) as probe_good,
       (select count(*) from public.port_goods) as rows,
       (select count(*) from public.price_record_pairs()) as recorded_pairs,
       (select count(*) from public.news_kinds k where k.kind = 'WEEK_PRICE') as kind_exists,
       (select count(*) from information_schema.columns c where c.table_name = 'port_goods' and c.column_name = 'list_mid') as column_exists,
       (select jsonb_object_agg(f, md5(replace(pg_get_functiondef(f::regprocedure), E'\r', ''))) from unnest(array[
          'world.mid_price(uuid,uuid,numeric)', 'world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)',
          'world.good_mids(uuid)', 'world.cargo()', 'public.price_path(uuid,uuid,integer)', 'public.next_drift_change_at(timestamp with time zone)',
          'world.price_why(uuid,uuid)', 'public.tick_market_drift(timestamp with time zone,uuid)', 'public.tick_market_drift_each_port()']) f) as bodies;
rollback;
