import { useLayoutEffect, useRef } from "react";
import type { ViewBox } from "../../lib/geo";
import {
  formatInt,
  formatRealShort,
  voyageDaysToRealMs,
} from "../../lib/format";
import { useT } from "../../lib/i18n";
import { PAPER_EDGE, roseOf } from "../../chart";
import { pointOnGlass, type OrderCourse } from "./orderCourse";

// THE ROUTE'S PILL (2026-12-04, the mock's paper chart): the distance and the time of the course in hand, in a red pill BESIDE the
// line, so the chart says what the order strip says without a look away. Both figures are the server's (./orderFigures.ts); nothing
// is drawn until both are known. It stands on the first place along the line (half way first), on the side of it, that covers
// no fleet mark, no tag, no name and no control. It takes no press and moves nothing.

const ALONG = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.1, 0.9];
const SIDES = [1, -1] as const;
/** What the pill keeps off: her fleets' marks and tags, every harbour's, sea's and fleet's name, the controls. */
const KEEP_OFF =
  '[data-fleet-plate], [data-label-id], [data-testid="map-label-flag"], [data-testid="map-view-controls"] button';

export function RoutePill({
  course,
  box,
  unitsPerPx,
}: {
  course: OrderCourse;
  box: ViewBox;
  unitsPerPx: number;
}) {
  const t = useT();
  const el = useRef<HTMLDivElement | null>(null);
  const shown = course.nm !== null && course.days !== null;
  const W = box.width / unitsPerPx;
  const H = box.height / unitsPerPx;
  const stand = (f: number, side: 1 | -1, h: number) => {
    const p = pointOnGlass(course.legs, box, unitsPerPx, f);
    if (p === null) return null;
    // beside the line: half the pill's height and a little air to the side the normal points
    const d = h / 2 + 10;
    return { x: p.x + p.nx * d * side, y: p.y + p.ny * d * side };
  };
  // placed on the node itself, as the glide of a fleet is (no state: the place is a measurement of what stands on the glass now)
  useLayoutEffect(() => {
    const run = () => {
      const node = el.current;
      const parent = node?.offsetParent;
      if (!node || !parent) return;
      const frame = parent.getBoundingClientRect();
      const marks = [...document.querySelectorAll(KEEP_OFF)]
        .map((m) => m.getBoundingClientRect())
        .filter((r) => r.width > 0);
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      const rose = roseOf(W, H);
      const free = (p: { x: number; y: number }) => {
        // nor the paper's compass rose (its box, as the names keep off it: ChartCanvas)
        if (
          Math.abs(p.x - rose.x) < rose.r * 1.1 + w / 2 &&
          Math.abs(p.y - rose.y) < rose.r * 1.4 + h / 2
        )
          return false;
        const l = frame.left + p.x - w / 2 - 3;
        const top = frame.top + p.y - h / 2 - 3;
        return !marks.some(
          (m) =>
            l < m.right &&
            l + w + 6 > m.left &&
            top < m.bottom &&
            top + h + 6 > m.top,
        );
      };
      let place: { x: number; y: number } | null = null;
      for (const f of ALONG) {
        for (const side of SIDES) {
          const p = stand(f, side, h);
          if (
            p === null ||
            p.x - w / 2 < PAPER_EDGE ||
            p.x + w / 2 > W - PAPER_EDGE ||
            p.y - h / 2 < PAPER_EDGE ||
            p.y + h / 2 > H - PAPER_EDGE ||
            !free(p)
          )
            continue;
          place = p;
          break;
        }
        if (place !== null) break;
      }
      node.style.visibility = place === null ? "hidden" : "visible";
      if (place !== null)
        node.style.transform = `translate(${Math.round(place.x)}px, ${Math.round(place.y)}px) translate(-50%, -50%)`;
    };
    run();
    // and once more after the names are planned (they stand after this render): the pill keeps off the plan as it is on the glass
    const frameId = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frameId);
  });
  if (!shown) return null;
  return (
    <div
      ref={el}
      className="pointer-events-none absolute top-0 left-0 rounded-full bg-paper-chart-route px-3 py-1 text-t-caption font-bold whitespace-nowrap text-[#fff6e4] tabular-nums shadow-[0_2px_4px_rgba(43,32,21,0.45)]"
      style={{ visibility: "hidden" }}
      data-testid="map-route-pill"
    >
      {t("map.milesShort", { n: formatInt(Math.round(course.nm as number)) })} ·{" "}
      {formatRealShort(voyageDaysToRealMs(course.days as number))}
    </div>
  );
}
