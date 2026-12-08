-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 272 - A NEW COMPANY SAILS WITH HER FIRST CARGO  (migration 0569; the gameplay plan of 2026-12-07, row "First cargo, not a
--             quest": 4 of 4 real sign-ups left before their first trade. Lit, her first ship starts loaded with one good of her
--             founding city, bought there at its price out of her purse, and her Trade opens on its best sale)
--
--   Played through the door a player presses to sign up (cmd.found_house), the read her Trade asks (world.first_cargo) and the best
--   sales Trade prints (world.best_sales).
--
-- @pass FC_DARK     dark: a company founded at the door has an empty hold, her whole start and no record; the read is {on: false}
-- @pass FC_LOAD     lit: she holds ONE good of Lisbon's, the units recorded; her purse is her start less exactly what she paid, at most
--                   half; one BUY ledger row of that sum, one BOUGHT event; with the city purses lit Lisbon's BUY flow from her is the same
--                   sum (her coin to the city: none made or lost)
-- @pass FC_READ     the read names the good, her fleet, what she paid; world.best_sales from her hold sells it at a gain within the knob's time
-- @pass FC_ONCE     the load run again buys nothing; a company founded by public.new_house directly (not the door) is handed nothing
-- @pass FC_NONE     with no budget (first_cargo_purse_share 0) nothing is bought, her purse is whole and the record says E_NO_GAIN
-- @pass FC_SALE     docked at that sale's city, SELL ALL of it: her purse ends above her whole start (the first profit)
-- ═══════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0569-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0569-4000-8000-0000000002b1';
  c_c    constant uuid := '00000000-0569-4000-8000-0000000002c1';
  c_d    constant uuid := '00000000-0569-4000-8000-0000000002d1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_start bigint := public.wc_int('starting_ducats');
  v_r     jsonb;
  v_rec   jsonb;
  v_read  jsonb;
  v_sale  jsonb;
  v_pl    uuid;
  v_f     uuid;
  v_paid  bigint;
  v_flow  bigint;
  v_to    uuid;
begin
  if v_lis is null or to_regprocedure('public.first_cargo_load(uuid)') is null then
    raise exception 'PROOF 272: Lisbon, or 0569, is not in this world';
  end if;
  if public.wc('first_cargo_enabled') <> 'false'::jsonb or public.wc_num('first_cargo_purse_share') <> 0.5 or public.wc_num('first_cargo_max_seconds') <> 180 then
    raise exception 'PROOF 272: the switch is not dark at 0.5 and 180: %, %, %', public.wc('first_cargo_enabled'), public.wc('first_cargo_purse_share'), public.wc('first_cargo_max_seconds');
  end if;

  -- ── DARK ──
  perform cmd.assume_identity(c_a);
  v_r := cmd.found_house('Casa Vazia Proof', 'PRT');
  v_pl := (v_r ->> 'player_id')::uuid;
  select f.id into v_f from public.fleets f where f.player_id = v_pl;
  if (v_r ->> 'ok')::boolean is not true
     or exists (select 1 from public.ships s, jsonb_each(s.cargo) c where s.fleet_id = v_f and (c.value #>> '{}')::numeric > 0)
     or (select p.ducats from public.players p where p.id = v_pl) <> v_start
     or (select p.first_cargo from public.players p where p.id = v_pl) is not null
     or world.first_cargo() <> '{"on": false}'::jsonb then
    raise exception 'FC_DARK: % / %', v_r, world.first_cargo();
  end if;
  raise notice 'PASS: FC_DARK — dark: founded at the door with an empty hold and her whole %; the read {on: false}', v_start;

  -- ── LIT ──
  update public.world_config set value = 'true'::jsonb where key = 'first_cargo_enabled';
  perform cmd.assume_identity(c_b);
  v_r := cmd.found_house('Casa Carga Proof', 'PRT');
  v_pl := (v_r ->> 'player_id')::uuid;
  select f.id into v_f from public.fleets f where f.player_id = v_pl;
  select p.first_cargo into v_rec from public.players p where p.id = v_pl;
  if (v_r ->> 'ok')::boolean is not true or v_rec is null or v_rec ->> 'good' is null then
    raise exception 'FC_LOAD: lit, nothing was bought at Lisbon: % / %', v_r, v_rec;
  end if;
  v_paid := (v_rec ->> 'paid')::bigint;
  select coalesce(sum(t.ducats), 0) into v_flow from public.treasury_flows t where t.player_id = v_pl and t.port_id = v_lis and t.kind = 'BUY';
  if v_rec ->> 'port' <> 'LIS' or (v_rec ->> 'units')::numeric < 1 or v_paid <= 0 or v_paid > floor(v_start * 0.5) + 1
     or public.fleet_cargo_qty(v_f, v_rec ->> 'good') <> (v_rec ->> 'units')::numeric
     or (select count(distinct c.key) from public.ships s, jsonb_each(s.cargo) c where s.fleet_id = v_f and (c.value #>> '{}')::numeric > 0) <> 1
     or (select p.ducats from public.players p where p.id = v_pl) <> v_start - v_paid
     or (select count(*) from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> 1
     or (select l.ducats_delta from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> -v_paid
     or (select count(*) from public.events e where e.player_id = v_pl and e.kind = 'BOUGHT') <> 1
     or v_flow <> (case when public.city_treasury_on() then v_paid else 0 end) then
    raise exception 'FC_LOAD: % / purse % / flows %', v_rec, (select p.ducats from public.players p where p.id = v_pl), v_flow;
  end if;
  raise notice 'PASS: FC_LOAD — % % bought at Lisbon for % of her %: her purse %, one BUY row, the city %',
    v_rec ->> 'units', v_rec ->> 'good', v_paid, v_start, v_start - v_paid, case when public.city_treasury_on() then 'took it' else 'purses dark' end;

  v_read := world.first_cargo();
  v_sale := (select s.value from jsonb_array_elements(world.best_sales(v_f, v_lis) -> 'goods') s
              where s.value ->> 'good' = v_rec ->> 'good' and s.value ->> 'basis' = 'on_board');
  if (v_read ->> 'on')::boolean is not true or v_read ->> 'good' <> v_rec ->> 'good' or (v_read ->> 'fleet')::uuid <> v_f
     or (v_read ->> 'paid')::bigint <> v_paid or v_read ->> 'sell_at' is null
     or v_sale is null or (v_sale ->> 'pays')::boolean is not true or (v_sale ->> 'profit')::numeric <= 0
     or (v_sale ->> 'seconds')::numeric > 180 * 2 then
    raise exception 'FC_READ: read % / sale %', v_read, v_sale;
  end if;
  raise notice 'PASS: FC_READ — the read names % on her fleet; from her hold it sells best at % in % s for +%', v_read ->> 'good', v_sale ->> 'port', v_sale ->> 'seconds', v_sale ->> 'profit';

  if public.first_cargo_load(v_pl) <> v_rec or (select count(*) from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> 1 then
    raise exception 'FC_ONCE: the load run again bought more';
  end if;
  v_r := to_jsonb(public.new_house(c_c, 'Casa Direta Proof', 'PRT'));
  if (select p.first_cargo from public.players p where p.auth_uid = c_c) is not null
     or exists (select 1 from public.ships s, jsonb_each(s.cargo) c where s.player_id = (select p.id from public.players p where p.auth_uid = c_c) and (c.value #>> '{}')::numeric > 0) then
    raise exception 'FC_ONCE: a company founded by public.new_house directly was handed a cargo';
  end if;
  raise notice 'PASS: FC_ONCE — the load again buys nothing; public.new_house alone hands nothing';

  -- ── NO BUDGET ──
  update public.world_config set value = '0'::jsonb where key = 'first_cargo_purse_share';
  perform cmd.assume_identity(c_d);
  v_r := cmd.found_house('Casa Pobre Proof', 'PRT');
  if (v_r ->> 'ok')::boolean is not true
     or (select p.first_cargo ->> 'why' from public.players p where p.id = (v_r ->> 'player_id')::uuid) is distinct from 'E_NO_GAIN'
     or (select p.ducats from public.players p where p.id = (v_r ->> 'player_id')::uuid) <> v_start
     or exists (select 1 from public.ledger l where l.player_id = (v_r ->> 'player_id')::uuid and l.kind = 'BUY') then
    raise exception 'FC_NONE: %', (select p.first_cargo from public.players p where p.id = (v_r ->> 'player_id')::uuid);
  end if;
  update public.world_config set value = '0.5'::jsonb where key = 'first_cargo_purse_share';
  raise notice 'PASS: FC_NONE — no budget: nothing bought, her % whole, E_NO_GAIN recorded', v_start;

  -- ── THE FIRST PROFIT: docked at the sale's city (she is placed there: the voyage is the voyage proofs'), SELL ALL ──
  perform cmd.assume_identity(c_b);
  select p.id into v_to from public.ports p where p.code = v_sale ->> 'port' and p.kind = 'HARBOUR';
  update public.fleets set port_id = v_to, status = 'DOCKED' where id = v_f;
  v_r := cmd.do_sell(v_f, jsonb_build_object('good', (select g.id from public.goods g where g.code = v_rec ->> 'good')));
  if public.fleet_cargo_qty(v_f, v_rec ->> 'good') > 0 or (select p.ducats from public.players p where p.id = v_pl) <= v_start then
    raise exception 'FC_SALE: sold % at %, purse % (start %)', v_r, v_sale ->> 'port', (select p.ducats from public.players p where p.id = v_pl), v_start;
  end if;
  raise notice 'PASS: FC_SALE — sold at %: her purse % against her start %', v_sale ->> 'port', (select p.ducats from public.players p where p.id = v_pl), v_start;
end
$p$;
