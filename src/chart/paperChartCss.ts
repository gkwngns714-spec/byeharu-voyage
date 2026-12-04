// THE CHART IS ONE INK CHART ON PAPER (2026-12-03, docs/design/renewal-2026-12-03/b-port.md, "The map is one ink chart").
//
// Every layer of the chart paints through the `--color-chart-*` tokens and the `.bv-sun-*` rules of src/index.css. Inside a
// chart (`ChartCanvas`'s root carries `bv-paper-chart`) THIS file re-points those tokens at the paper's inks, so the coast,
// the marks and the names are drawn by the same layers with the same data: vellum sea, ochre land with a blue wash along
// the coast, ink coast and names. The page around the chart (the dark game) keeps its own tokens.
//
// DAY AND NIGHT ARE ONLY A PAPER TINT (the review: the bright day half clashed with the dark game). The Sun's mask
// (./DaylightSheet.tsx) still lays the day picture over the night one; the two pictures are the same paper, the night one a
// shade darker, so the terminator reads as the lamp-lit half of one sheet and never as a second palette.
//
// A STRING AND NOT A .css IMPORT: the chart's pure half is imported by the specs under Node, where a stylesheet import does not parse.
// ChartCanvas lays it as one hoisted, deduplicated <style> (React's `href` + `precedence`).

export const PAPER_CHART_CSS = `.bv-paper-chart {
  /* night (the darker tint) */
  --color-chart-sea: #e6d6b0;
  --color-chart-land: #cbab6c;
  --color-chart-coast: #3b2a1c;
  --color-chart-deep: #d9c79c;
  --color-chart-shallow: #8fb3ad;
  --color-chart-relief: #b0904f;
  --color-chart-grid: rgb(74 53 36 / 0.16);
  --color-chart-sea-name: #6a5638;
  /* day (the paper itself) */
  --color-chart-day-sea: #f6ecd2;
  --color-chart-day-shallow: #8fb3ad;
  --color-chart-day-coast: #3b2a1c;
  --color-chart-day-ice: #d8bb7e;
  --color-chart-day-boreal: #d8bb7e;
  --color-chart-day-temperate: #d8bb7e;
  --color-chart-day-arid: #d8bb7e;
  --color-chart-day-tropic: #d8bb7e;
  --color-chart-day-mark: #2b2015;
  --color-chart-day-hull: #3066c8;
  --color-chart-day-name-halo: #f6ecd2;
  /* the inks a mark or a name is set in, on paper */
  --color-ink: #2b2015;
  --color-ink-muted: #5c4b35;
  --color-ink-faint: #5c4b35;
  --color-harbour-light: #2b2015;
  --color-success: #1c6a3f;
  --color-danger: #a3271c;
  --color-merchant: #2c5aa8;
  background-color: var(--color-chart-day-sea);
}

/* A keyline round a hull is ink on paper (the sea's colour would be a pale rim on a pale sea). */
.bv-paper-chart .bv-sun-hull-keyline {
  stroke: #2b2015;
}

/* Names: a harbour's in the serif name face, a water's in spaced italic serif, as a chart is lettered. A fleet's keeps the
   sans of every figure and label, on its brass-edged plate (./LabelsLayer.tsx). */
.bv-paper-chart [data-testid='map-labels'] text:not([data-label-tone='fleet']) {
  font-family: var(--font-name);
  font-weight: 600;
}
.bv-paper-chart [data-testid='map-sea-names'] text {
  font-family: var(--font-name);
  font-style: italic;
}
`
