-- 0591 AFTER (read only, once after the push): the kept squares of every stored course are what the walk answers on production too. One
-- statement; it calls public.leg_squares_walked alone (STABLE: it reads the stored course and walks it as the door does; about 130 walks).
--   expected: rows 64256; sample over 100; differ 0. `differ` above 0: the boards could call a leg open that the door refuses (the door walks
--   the course itself and is never wrong); run scripts/build-leg-squares.mjs against production's world and ship the table again.
begin transaction read only;
set local statement_timeout = '15s';
select (select count(*) from public.sea_leg_squares) as rows,
       count(*) as sample,
       count(*) filter (where k.squares is distinct from public.leg_squares_walked(k.from_port, k.to_port)) as differ
  from public.sea_leg_squares k
 where hashtext(k.from_port::text || k.to_port::text) % 499 = 0;
rollback;
