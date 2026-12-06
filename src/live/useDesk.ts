// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE COMMAND DESK'S EDGE READS (docs/COMMAND_DESK.md §5.8, §7.6) — the trip's board and why a price is what
// it is; asked when the desk opens them, and again at the MARKET'S EDGE (the served clock.next_change_at), never on the beat.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// They ride `useServedRead` (one subject, the last answer kept while the next is on the wire — a re-ask
// never blanks the figures), with its `trigger` moved by `useReaskAtEdge` (the edge idiom's one home)
// instead of the world's 3-s beat: world.good_board costs ~0.3–0.5 s on prod (0171's dev-log), and a
// price moves only at the edge. A change the player makes — a trade, a fleet chosen, an amount — is a
// new QUESTION, so it is asked at once and the old figures stand, `stale`, until it lands.
//
// REMEMBERED UNTIL THE EDGE (2026-10-19, owner: "when pressing a different trade goods, it takes too long
// to load"): each read keeps its answer (src/store/resourceCache.ts) under its own question until the
// market's next edge — the moment the open desk would re-ask it anyway — so going back to a good just
// shown draws at once. (The watchlist, the outlook and their prefetch left with the Markets face, owner
// row 218.) One spelling of each question, below.

import { useCallback, useState } from 'react'
import { useReaskAtEdge } from '../components/ui'
import { useShellState } from '../app/shellState'
import { worldBestSales, worldGoodBoard, worldPriceWhy } from '../lib/rpc'
import { refused } from '../lib/rpc'
import type { BestSales, GoodBoard, PriceWhy, RpcResult } from '../lib/rpc'
import { useServedRead, type ServedRead } from './useServedRead'
import { msUntilEdge } from '../store/resourceCache'

type Clocked = { clock: { now: string; next_change_at: string } }

/** One desk question: what it is FOR, what is asked, and the RPC. */
interface DeskRead<V> {
  subject: string | null
  question: string | null
  ask: () => Promise<RpcResult<V>>
}

/** A served read with a clock, re-asked when its own edge passes, kept until then. */
function useEdgeRead<V extends Clocked>(name: string, { subject, question, ask }: DeskRead<V>): ServedRead<V> {
  const { nowMs } = useShellState()
  const [edges, setEdges] = useState(0)
  const read = useServedRead<V>(subject, ask, {
    question,
    trigger: edges,
    name,
    freshMs: (v: V) => msUntilEdge(v.clock),
  })
  const edgeMs = read.view ? Date.parse(read.view.clock.next_change_at) : null
  const atMs = read.view ? Date.parse(read.view.clock.now) : null
  useReaskAtEdge(
    edgeMs,
    atMs,
    nowMs,
    useCallback(() => setEdges((n) => n + 1), []),
  )
  return read
}

// ── ONE GOOD BOARD ON THE WIRE AT A TIME (owner row 400, 2026-12-07: "i press sell and it says canceling statement due to statement
// timeout") ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Measured on prod that night (scripts/ops/harness/sell-fixes/profile-good-board.sql): ONE world.good_board of her company took 8.6 s on
// a calm database, over the 8 s a signed-in player's statement is given, and Your cargo asked one for EVERY good of her hold AT ONCE,
// again after every trade. Two of them held the database up for minutes (the arrivals beat went from 130 ms to 10 s and 19.8 s; every
// job of the minute ran 17-35 s), and her Sell beside them, about a second alone, ran past the limit and was cut. So the boards wait in
// ONE line: the next is asked when the one before has answered or been cut. A question a newer one has replaced while it waited (a
// trade moved her fleet's version) is not asked at all.
let boardLine: Promise<unknown> = Promise.resolve()
const boardAsked = new Map<string, string>()
const REPLACED = refused<GoodBoard>({ code: 'E_REPLACED', sentence: 'A newer question replaced this one.', fixes: [], source: 'fault' })

function inBoardLine(subject: string, question: string, ask: () => Promise<RpcResult<GoodBoard>>): Promise<RpcResult<GoodBoard>> {
  boardAsked.set(subject, question)
  const mine = boardLine.then(() => (boardAsked.get(subject) === question ? ask() : REPLACED))
  boardLine = mine.catch(() => undefined)
  return mine
}

function goodBoardRead(
  goodId: string | null,
  fleetId: string | null,
  fleetVersion: number | null,
  qty: number | null,
  fromPortId: string | null,
): DeskRead<GoodBoard> {
  const subject = goodId && fleetId ? `${goodId}:${fleetId}` : null
  const question = subject ? `${subject}:${fleetVersion ?? '-'}:${qty ?? '-'}:${fromPortId ?? '-'}` : null
  return {
    subject,
    question,
    ask: () => inBoardLine(subject as string, question as string, () => worldGoodBoard(goodId as string, fleetId as string, fromPortId, qty)),
  }
}

function priceWhyRead(portId: string | null, goodId: string | null): DeskRead<PriceWhy> {
  const subject = portId && goodId ? `${portId}:${goodId}` : null
  return { subject, question: subject, ask: () => worldPriceWhy(portId as string, goodId as string) }
}

/** One good at every city for this fleet (world.good_board). A trade (the fleet's version) or a new
 *  amount is a new question. */
export function useGoodBoard(
  goodId: string | null,
  fleetId: string | null,
  fleetVersion: number | null,
  qty: number | null,
  /** The city it would be bought at (the plan builder's choice); null: the board's own (the cheapest). */
  fromPortId: string | null = null,
): ServedRead<GoodBoard> {
  return useEdgeRead('good_board', goodBoardRead(goodId, fleetId, fleetVersion, qty, fromPortId))
}

function bestSalesRead(fleetId: string | null, fleetVersion: number | null, portId: string | null): DeskRead<BestSales> {
  const subject = fleetId && portId ? `${fleetId}:${portId}` : null
  return {
    subject,
    // a trade moves her hold, and so the units that fit and the figures: a new question, as good_board's
    question: subject ? `${subject}:${fleetVersion ?? '-'}` : null,
    ask: () => worldBestSales(fleetId as string, portId as string),
  }
}

/** The best sale of every good the city in hand sells, for this fleet (world.best_sales, 0348) — ONE read for the
 *  whole board, never one per card; kept until the market's edge, asked again there, never on the beat. A refusal
 *  or a timeout is no view: the cards simply draw no line. */
export function useBestSales(fleetId: string | null, fleetVersion: number | null, portId: string | null): ServedRead<BestSales> {
  return useEdgeRead('best_sales', bestSalesRead(fleetId, fleetVersion, portId))
}

/** Why a good's market price at one city is what it is (world.price_why, 0185). */
export function usePriceWhy(portId: string | null, goodId: string | null): ServedRead<PriceWhy> {
  return useEdgeRead('price_why', priceWhyRead(portId, goodId))
}
