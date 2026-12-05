// Two harbour pictures at dawn, drawn from plain shapes in a 400 x 100 box: the quay at y 72, water under it.
// The left third of each is kept low (open water, one small boat) so the harbour's name can sit on the sky there.
const G = 72
const r1 = (n) => Math.round(n * 10) / 10
const box = (x, w, h) => `M${x} ${G}V${G - h}H${x + w}V${G}Z`
const gable = (x, w, h, r) => `M${x} ${G}V${G - h}L${x + w / 2} ${G - h - r}L${x + w} ${G - h}V${G}Z`
const crenel = (x, w, h, n) => {
  const u = w / (2 * n + 1)
  let d = `M${x} ${G}V${G - h + 3}`
  for (let i = 0; i < n; i++) d += `v-3h${r1(u)}v3h${r1(u)}`
  return d + `v-3h${r1(u)}V${G}Z`
}
const spire = (cx, w, h, tip) => `M${cx - w / 2} ${G}V${G - h}L${cx} ${G - h - tip}L${cx + w / 2} ${G - h}V${G}Z`
const mast = (x, h) => `M${x - 0.8} ${G - 3}V${G - h}h1.6V${G - 3}ZM${x - 9} ${G - h + 6}h18v1.3h-18ZM${x - 6} ${G - h + 14}h12v1.3h-12Z`
const hull = (x, w) => `M${x} ${G - 6}h${w}l-5 7H${x + 5}Z`
const palm = (x, h) => `<path d="M${x} ${G}v-${h}M${x} ${G - h}c-5-5-11-4-14 0M${x} ${G - h}c5-5 11-4 14 0M${x} ${G - h}c-3-7-9-9-13-7M${x} ${G - h}c3-7 9-9 13-7" fill="none" stroke="#050d18" stroke-width="2.2" stroke-linecap="round"/>`
const lit = (pts) => pts.map(([x, y]) => `<rect x="${x}" y="${G - y}" width="2" height="2.6" fill="#ffdf9f"/>`).join('')
const sun = (x) => `<circle cx="${x}" cy="${G}" r="46" fill="#ffd28a" fill-opacity=".14"/><circle cx="${x}" cy="${G}" r="26" fill="#ffd28a" fill-opacity=".2"/><circle cx="${x}" cy="${G + 1}" r="12" fill="#fff0c8"/>`
const sea = (x) => `<rect y="${G}" width="400" height="${100 - G}" fill="url(#g-water)"/><path d="M0 ${G}H400" stroke="#f6cf8a" stroke-opacity=".8" stroke-width="1"/>
  <path d="M${x - 20} ${G + 4}h40M${x - 14} ${G + 9}h28M${x - 9} ${G + 14}h18M${x - 5} ${G + 19}h10" stroke="#ffe7b0" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M110 ${G + 6}h40M274 ${G + 11}h54M320 ${G + 6}h36M20 ${G + 12}h30M340 ${G + 16}h44M66 ${G + 19}h26" stroke="#e2b45c" stroke-opacity=".28" stroke-width="1"/>`
const sky = `<rect width="400" height="${G}" fill="url(#g-sky)"/>`

export const SKY = `
  <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10253f"/><stop offset=".42" stop-color="#35557b"/><stop offset=".74" stop-color="#b98a5e"/><stop offset="1" stop-color="#f9cf88"/></linearGradient>
  <linearGradient id="g-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a6442"/><stop offset=".35" stop-color="#1a2f49"/><stop offset="1" stop-color="#08121f"/></linearGradient>
  <symbol id="sky-lisbon" viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice">
    ${sky}${sun(208)}
    <path d="M0 ${G}V63c50-4 110-3 170-6 44-3 84-9 124-8 40 1 70 8 106 6V${G}Z" fill="#22395a" fill-opacity=".92"/>
    <path d="M332 ${G}c10-15 24-22 42-23 12-1 20 3 26 6V${G}Z" fill="#050d18"/>
    <path d="${box(148, 18, 17)}${crenel(145, 24, 20, 3)}${box(153, 10, 27)}${crenel(151, 14, 30, 2)}${hull(180, 34)}${mast(197, 31)}${hull(224, 26)}${mast(237, 24)}${gable(258, 14, 9, 6)}${box(273, 12, 13)}${gable(286, 16, 15, 7)}${crenel(304, 12, 31, 2)}${gable(316, 18, 21, 9)}${crenel(334, 12, 31, 2)}${crenel(352, 44, 30, 5)}${crenel(348, 11, 38, 2)}${crenel(389, 11, 38, 2)}${crenel(366, 13, 44, 2)}" fill="#050d18"/>
    <path d="M371.9 ${G - 44}v-10h1.3v10ZM373.2 ${G - 54}l9 2.6-9 2.6Z" fill="#e2b45c"/>
    <circle cx="325" cy="${G - 14}" r="3" fill="#ffdf9f"/>
    ${lit([[156, 19], [156, 9], [263, 6], [278, 8], [291, 9], [297, 9], [308, 20], [338, 20], [356, 20], [366, 20], [384, 20], [371, 33], [352, 28], [393, 28]])}
    ${sea(208)}
  </symbol>
  <symbol id="sky-seville" viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice">
    ${sky}${sun(226)}
    <path d="M0 ${G}V64c60-4 120-2 190-6 80-4 140 2 210-2V${G}Z" fill="#22395a" fill-opacity=".92"/>
    <path d="${hull(48, 24)}${mast(60, 16)}${crenel(178, 22, 19, 4)}${box(184, 10, 25)}${crenel(182, 14, 28, 2)}${box(187, 4, 34)}${hull(210, 30)}${mast(225, 26)}${box(252, 50, 22)}${gable(254, 22, 22, 8)}${gable(278, 24, 26, 10)}${spire(253, 4, 26, 10)}${spire(277, 4, 30, 10)}${spire(302, 4, 30, 10)}${box(307, 15, 37)}${box(309.5, 10, 43)}${box(311.5, 6, 48)}${spire(314.5, 4, 48, 7)}${gable(338, 16, 9, 6)}${box(356, 14, 12)}${gable(372, 16, 9, 5)}${box(390, 10, 11)}" fill="#050d18"/>
    ${palm(244, 14)}${palm(330, 16)}${palm(350, 12)}
    ${lit([[188, 12], [188, 22], [262, 12], [270, 12], [286, 14], [294, 14], [313, 16], [313, 28], [313, 39], [344, 5], [361, 7], [378, 5]])}
    ${sea(226)}
  </symbol>`
