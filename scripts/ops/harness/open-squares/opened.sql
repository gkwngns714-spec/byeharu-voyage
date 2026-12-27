-- 0591 AFTER (read only, any time after the push): what has been sold. One statement, no function called.
--   Per square: how many companies opened it and the coin paid; `companies` is every company of people that opened at least one.
begin transaction read only;
set local statement_timeout = '15s';
select c.square_id, s.name, count(*) as companies_opened, sum(c.price) as coin_paid, min(c.opened_at) as first_at, max(c.opened_at) as last_at,
       (select count(distinct x.player_id) from public.company_squares x) as companies
  from public.company_squares c join public.map_squares s on s.id = c.square_id
 group by c.square_id, s.name
 order by count(*) desc, c.square_id;
rollback;
