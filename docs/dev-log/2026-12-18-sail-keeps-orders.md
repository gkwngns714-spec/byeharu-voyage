# 2026-12-18: a refused Sail leaves her orders (migration 0582)

The defect (UX B3, found 2026-12-15, to fix before the launch of 22 Dec): the Map's Sail cleared the fleet's waiting orders in one call
(`cmd.clear`, or `cmd.divert` under way) and queued the new route in a second (`cmd.issue_lines`). A route the server refused in the
second call left her with neither. A refused route must leave the old orders standing.

## What was built
- **Server, one door:** `cmd.replace_lines(p_fleet, p_lines, p_expected_version, p_turn)`, authenticated only. It asks whose fleet she
  is and the version she was read at, then inside ONE sub-transaction: `cmd.clear` (her pending and failed orders), or with `p_turn`
  `cmd.divert` (`{dest}` or `{point}`, with `path`); then `cmd.issue_lines` with the lines. A refusal of any of the three, or a line of
  the new plan that ran at once and was refused, raises inside the block: the clear, the turn and the lines are all taken back and the
  refusal is answered as it was said, with the queue that stands. No lines: only the clear or the turn.
- **No rule of its own.** The three doors are called, not copied. The door's own two guards are the owner and the version, and the
  version has to be asked there: the clear and the turn move it before `cmd.issue_lines` could ask.
- **Registry:** one hunk in `public.client_rpc_entry_points()`, so the writers law still reads zero.
- **Client:** `useRouteBuilder.ts` `replace` is one call (`worldStore.replaceLines` → `cmdReplaceLines`); its clear / divert / issue
  pair is gone. Nothing else of the tray changed.

## Decided by default
- **A line refused as it runs at once is a refusal of the route.** `cmd.issue_lines` answers ok when the lines are queued, then runs
  what she can run; a SAIL the sea refuses then stands `failed` in her queue. Through the new door that is a refusal too: the whole act
  is taken back, so no refused order of the new route is left halting her, and her old orders stand.
- **An empty plan only clears (or turns).** The tray needs it when she is already bound for the first stop, or made it between the
  press and the read. It is `cmd.clear` / `cmd.divert` called, nothing more.
- **`cmd.divert`'s own raise (`E_DIVERT_FAILED`) is not caught.** It leaves the door as it leaves `cmd.divert`: the whole call is
  rolled back and the client is told, as before.
- Migration number **0582** (prod head 0581 read on 2026-12-18; no open PR carries a migration).

## Proofs
- **The migration's probe** (rolled back), a new house under way with one order waiting: a refused plan, and a refused plan with a
  turn, leave her order, her voyage and her version as they were; a stale version and a stranger are refused; a good plan cancels the
  waiting order and queues the new line; a good turn turns her and queues the line behind it. Run once on the local chain with
  production's default grants planted (`alter default privileges ... grant execute on functions to service_role` in `public` and
  `cmd`), and once clean: both passed; the door's grants read `postgres` and `authenticated` only.
- **Proof 277** (the quay): a route whose SAIL is queued and refused as it runs is a refusal of the door, her old refused order stands,
  no row of the new route is kept, the version is as it was; a good route cancels the old order and she sails; no lines only clears;
  the grants and the registry. 4 of 4 markers. Proof 03 (grant lockdown) passed with the door in the world.
- **Browser, `tests/send.keepsOrders.spec.ts`** (390 and 1440, a local world): the two-fleet world with the queue's room shut
  (`order_queue_max` 0), so the tray calls the route open and the plan door refuses it at Sail. Sail is refused in the server's words,
  the tray stays, and asked again the tray still says "Replaces 1 order". **Run against the old two-call client it was red at that last
  line** (the status read "", the order gone); with the fix it passes at both sizes.
- **Production, read only, before the push** (`scripts/ops/harness/sail-keeps-orders/prod-check-0582.sql`): head 0581, the door absent,
  the hunk's anchor once in the live registry, the probe's three harbours from Lisbon (SET, OPO, SNL) with their drawn courses.

## Rollback
Forward only: a migration reversing the hunk and dropping `cmd.replace_lines`, and the client back to its two calls.
