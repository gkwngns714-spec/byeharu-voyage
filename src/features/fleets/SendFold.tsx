import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ChoiceRows,
  Figure,
  Note,
  Paper,
  Skeleton,
  type ChoiceOption,
} from "../../components/ui";
import { hqHref } from "../../app/hqPlace";
import { formatDucatsDelta, formatRealShort } from "../../lib/format";
import { useT } from "../../lib/i18n";
import type { FleetJobParams, FleetView, WorkerAction } from "../../lib/rpc";
import { setFleetJob, useJobEdits } from "../../live/useAwayReport";
import { litActions, useActionsRead } from "../../live/useWorkers";
import { portNameOf, useWorld } from "../../live/worldStore";

// SEND, UNDER HER CARD (renewal 2026-12-03, b-port.md "Fleets: Send on an idle ship opens a fold under that ship").
//
// The one paper of the Fleets screen: what she could be sent to do NOW, as the server offers it (world.actions, the same read the
// HQ's Assign asks: live/useWorkers.ts), best coin an hour first, and one brass Send that sets the served job as it stands
// (cmd.set_fleet_job through live/useAwayReport, the Assign's own door and key, so a refusal reads the same in both places).
// Nothing is worked out here: a run's profit, time and coin an hour are drawn as served.
// WHAT STAYS ON HQ'S ASSIGN: the count of runs, Bring home, Haul, the run's settings and the work of rounds. The outline Assign
// press opens it on HQ with the chosen run filled in (hqHref), so nothing a player could do became impossible.
// A press on a run only lights it: the figures and the press stand in a box of one height under the list, so nothing moves.

/** At most this many single runs are listed (best coin an hour first); the rest are on HQ's Assign. */
const RUNS = 4;

const timeOf = (a: WorkerAction): string =>
  a.interval_s !== null ? formatRealShort(a.interval_s * 1000) : "";

export function SendFold({
  fleet,
  onDone,
}: {
  fleet: FleetView;
  onDone: () => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const goodByCode = useWorld((s) => s.goodByCode);
  const portByCode = useWorld((s) => s.portByCode);
  const read = useActionsRead(`fleet:${fleet.id}`);
  const view = litActions(read.view);
  const key = `assign:${fleet.id}`;
  const pending = useJobEdits((s) => s.pending !== null);
  const refused = useJobEdits((s) => s.refused[key] ?? null);
  const [tried, setTried] = useState<string | null>(null);

  const options = useMemo(() => {
    if (!view || view.closed) return [];
    const near = view.options.find((o) => o.id === "sea:near");
    const best = view.options.find((o) => o.id === "sea:best");
    const runs = view.options
      .filter(
        (o) =>
          o.id.startsWith("sea:fixed:") &&
          o.end !== "store" &&
          (o.per_hour ?? o.net ?? 0) >= 0,
      )
      .map((o, i) => ({ o, i }))
      .sort(
        (a, b) =>
          (b.o.per_hour ?? -Infinity) - (a.o.per_hour ?? -Infinity) ||
          a.i - b.i,
      )
      .slice(0, RUNS)
      .map((x) => x.o);
    return [...runs, ...(near ? [near] : []), ...(best ? [best] : [])];
  }, [view]);
  const [asked, setPicked] = useState<string | null>(null);
  const picked = options.find((o) => o.id === asked) ?? options[0] ?? null;

  const name = (o: WorkerAction): string =>
    o.id === "sea:near"
      ? t("corp.near")
      : o.id === "sea:best"
        ? t("corp.bestRun")
        : `${goodByCode[o.good ?? ""]?.name ?? o.good ?? ""} → ${portNameOf(portByCode, o.sell ?? "")}`;
  const rows: ChoiceOption<string>[] = options.map((o) => ({
    value: o.id,
    label: name(o),
    hint:
      o.id === "sea:near" && o.base
        ? portNameOf(portByCode, o.base)
        : timeOf(o) || undefined,
    figure:
      o.per_hour !== null ? (
        <span
          className={o.per_hour < 0 ? "text-danger" : "text-success"}
          data-testid="fleet-send-rate"
        >
          {t("corp.perHour", { n: formatDucatsDelta(o.per_hour) })}
        </span>
      ) : undefined,
  }));

  const send = async () => {
    if (!picked?.job) return;
    setTried(picked.id);
    const ok = await setFleetJob(
      fleet.id,
      picked.job.kind,
      picked.job.params as FleetJobParams,
      key,
    );
    if (ok) onDone();
  };
  const refusal = !pending && tried === picked?.id ? refused : null;
  const assignHref = hqHref({
    ask: {
      sheet: "assign",
      worker: fleet.id,
      ...(picked?.id.startsWith("sea:fixed:")
        ? { good: picked.good, buy: picked.buy, sell: picked.sell }
        : {}),
    },
  });

  return (
    <Paper name={t("fleets.send")} className="mt-3" data-testid="fleet-send">
      {!view ? (
        read.loading || read.view === null ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <Note tone="neutral">{t("corp.noRun")}</Note>
        )
      ) : read.retrying ? (
        <Skeleton className="h-40 w-full" />
      ) : view.closed?.code === "E_SLOW" ? (
        <Button
          variant="secondary"
          className="w-full"
          busy={read.stale}
          onClick={read.again}
          data-testid="fleet-send-retry"
        >
          {t("corp.tryAgain")}
        </Button>
      ) : view.closed ? (
        <Note tone="neutral" data-testid="fleet-send-closed">
          {view.closed.sentence}
        </Note>
      ) : options.length === 0 ? (
        <Note tone="neutral" data-testid="fleet-send-norun">
          {t("corp.noRun")}
        </Note>
      ) : (
        <ChoiceRows
          label={t("corp.run")}
          value={picked?.id ?? null}
          onChange={setPicked}
          rows={rows}
          data-testid="fleet-send-runs"
        />
      )}
      {!view?.closed && (
        <>
          {/* THE FIGURES OF THE RUN CHOSEN, in a box of one height whatever is chosen (a press only selects) */}
          <div
            className="flex min-h-16 flex-wrap gap-x-6 gap-y-2"
            data-testid="fleet-send-figures"
            data-id={picked?.id}
          >
            <Cell
              word={t("corp.profit")}
              value={
                picked?.net != null ? (
                  <Figure
                    value={formatDucatsDelta(picked.net)}
                    tone={picked.net < 0 ? "danger" : "success"}
                  />
                ) : null
              }
            />
            <Cell
              word={t("corp.time")}
              value={
                picked && timeOf(picked) ? (
                  <Figure value={timeOf(picked)} />
                ) : null
              }
            />
            <Cell
              word={t("fleets.income")}
              value={
                picked?.per_hour != null ? (
                  <Figure
                    value={t("corp.perHour", {
                      n: formatDucatsDelta(picked.per_hour),
                    })}
                    tone={picked.per_hour < 0 ? "danger" : "success"}
                  />
                ) : null
              }
            />
          </div>
          {refusal && (
            <Note
              tone="danger"
              code={refusal.code}
              figures={refusal.figures}
              data-testid="fleet-send-refusal"
            >
              {refusal.sentence}
            </Note>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              size="lg"
              className="min-w-0 flex-[2]"
              busy={pending}
              disabled={pending || !picked?.job}
              onClick={() => void send()}
              data-testid="fleet-send-go"
            >
              {t("fleets.send")}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="min-w-0 flex-1"
              onClick={() => navigate(assignHref)}
              data-testid="fleet-send-assign"
            >
              {t("corp.assign")}
            </Button>
          </div>
        </>
      )}
    </Paper>
  );
}

function Cell({ word, value }: { word: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-t-caption text-ink-muted">{word}</span>
      <span className="text-t-body font-semibold tabular-nums">
        {value ?? "—"}
      </span>
    </div>
  );
}
