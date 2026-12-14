# Real-world raw-material prices — re-basing `base_value`

**Date:** 2026-10-30
**Scope:** the 342 tier-0 raw goods in `docs/design/raw-materials-economy/RAW_GOODS_CURRENT.tsv`
**Output:** `docs/design/raw-materials-economy/RAW_GOODS_REAL_WORLD.tsv`
(`code`, `name`, `old_base_value`, `new_base_value`, `basis`, `note`)

`gold` is unchanged at **660**. Every other raw good is re-based so that its price *relative* to gold
follows the early-modern record as closely as a 660-point scale allows. Nothing else in the repo was
touched: no migration, no code, no generator.

Every row is marked **SOURCED** (the number comes from a document cited below) or **INFERENCE**
(category placement by analogy). 14 rows are SOURCED; 328 are INFERENCE. No row is marked SOURCED
without a source listed in §6.

---

## 1. Read this first: a 660-point scale cannot hold real price ratios

The game's price axis runs from about **1** (fresh water) to **660** (gold) — a **660:1** span.

The real early-modern price axis, per pound of goods, runs from gold to wheat at about
**15,000:1**, and to sand or water at far more. A pound of powdered pepper in London in 1438 cost
18.03d; a pound of gold was worth roughly **10,850d**. Pepper was therefore about **1/600 of gold by
weight**. On a linear 660-point scale with gold at 660, pepper would be **1.1** and wheat **0.04**:
both pinned against the floor, with no room below them for the rest of the catalogue.

So the re-base is a **compression**, not a rescaling. I use one monotone power law:

> **new_base_value = 660 × (real_price / 10,850)^0.45**, clamped to the range [1, 660]

where `real_price` is the good's price in pence per avoirdupois pound (see §2).

Two consequences follow directly, and they are the honest summary of this file:

- **Every pairwise ratio is compressed by the same rule:** in-game ratio = (real ratio)^0.45.
  Pepper is 24.8× wheat in reality and **4.2×** in the game. Gold is 12× silver in reality and
  **3.06×** in the game. The *rank order* of every pair is preserved exactly; the *distance* is not.
- **The gold:silver ratio is the biggest single compromise in the file.** Silver lands at 215.73
  (660 ÷ 215.73 = 3.06) where the record says 11.3–13.0. §7 sets out why, and what the alternatives
  would cost.

### Why the exponent is 0.45 and not 1.0

The exponent has to place three things at once: gold at 660, the cheap staples inside single digits,
and the dearest spice at least into the low hundreds. The table shows the choice.

| exponent | silver | pepper | saffron | wheat | gold:silver | weight-priced goods forced to the 1.00 floor |
|---:|---:|---:|---:|---:|---:|---:|
| 1.00 (exact ratios) | 55.0 | 1.1 | 11.1 | 1.00 | 12.00 | **201 of 295** |
| 0.55 | 168 | 19.5 | 70 | 3.3 | 3.92 | 0 |
| 0.50 | 190 | 26.9 | 86 | 5.4 | 3.46 | 0 |
| **0.45 (chosen)** | **216** | **37.1** | **105** | **8.7** | **3.06** | **0** |
| 0.40 | 244 | 51.0 | 129 | 14.1 | 2.70 | 0 |

- **0.45** keeps wheat inside single digits (8.7) while lifting the dearest common spice, saffron,
  into the hundreds (105). It is the highest exponent that still does the second of those.
- **1.0** gives a mathematically exact chart, but 201 of the 295 goods that have a real price would
  fall below 1.0 and be clamped onto the floor — every grain, every fish, every timber, salt, iron,
  sugar cane. A catalogue with 201 identical 1.00 rows is not a usable trade economy, and it would
  also break the owner's own "cheapest bulk goods stay near single digits" band.
- **0.40** buys a little more spread at the top (silver 244) at the price of wheat rising to 14.1.

With 0.45 nothing is clamped at the floor except **fresh water**, which has no market price.

---

## 2. The price basis

All prices are **pence per avoirdupois pound** (1 lb = 453.6 g, 1 troy oz = 31.10 g), England,
c. 1438–1660. The game period is wider than that, and the sources are not all from one year; §7.4
says what that costs.

**Money and metal**

- **Silver:** the English mint standard of 1601 coined a troy pound of standard silver (11 oz 2 dwt
  fine) into **62 shillings** — "five shillings and two pence an ounce" (Adam Smith, *Wealth of
  Nations*, Book I ch. 11, giving the mint price). One troy pound = 12 oz; one avoirdupois pound =
  14.583 troy oz. So **1 lb av of silver = 14.583 × 62d = 904.2d**.
- **Gold:** taken at **12 × silver = 10,850d/lb av**. The bimetallic ratio over the game period runs
  11.3 (1493–1520) → 11.9 (1581–1600) → 13.0 (1601–20) → 13.4 (1621–40); 12 is the middle of the
  period the game covers (EB1911/Soetbeer table, §3).
- Every good's price is then divided by 10,850 to get its value relative to gold.

**Weights used for staples**

- Wheat: a Winchester bushel of wheat weighs 60 lb, so a nine-bushel quarter is **540 lb**. Middle
  wheat at Windsor 1595–1620 averaged **£1 12s 8⅞d = 392.9d** per nine-bushel quarter
  (Adam Smith, *Wealth of Nations*, Book I ch. 11) → **0.728d/lb**. (The eight-bushel equivalent of
  the same middle wheat is about 349d, i.e. 0.73d/lb over 480 lb — the same figure.)
- Fish, meat, fruit, timber are all priced per pound of the good as sold, not per "unit of account".

---

## 3. The anchors (SOURCED)

| good | real price used | vs gold by weight | basis in the file | source |
|---|---|---:|---|---|
| **gold** | 10,850d/lb av (= 12 × silver) | 1 | 660 (unchanged) | bimetallic ratio, EB1911 table; silver mint price, *Wealth of Nations* I.11 |
| **silver** | 904.2d/lb av (62s per troy lb = 5s 2d/oz) | 1/12 | 215.73 | *Wealth of Nations* I.11 (mint price); ratio from EB1911 |
| **black pepper** | 18.03d/lb, London 1438–39 | 1/602 | 37.05 | Munro, *Prices of Spices in Antwerp, London and Oxford in 1438-39* |
| **ginger** | 12.00d/lb, London 1438–39 | 1/904 | 30.85 | Munro (same table) |
| **cinnamon** | 24.15d/lb, London 1438–39 | 1/449 | 42.26 | Munro (same table) |
| **cloves** | 35.56d/lb, London 1438–39 | 1/305 | 50.30 | Munro (same table) |
| **mace** | 36.29d/lb, Oxford 1438–39 | 1/299 | 50.76 | Munro (same table) |
| **saffron** | 182.86d/lb, London 1438–39 | 1/59 | 105.09 | Munro (same table) |
| **white sugar** | 16.00d/lb, London 1438–39 | 1/678 | (reference only; sugar is refined, not a raw good here) | Munro (same table) |
| **wheat** | 0.728d/lb (392.9d per 540 lb), Windsor 1595–1620 | 1/14,900 | 8.75 | *Wealth of Nations* I.11 |
| **tea** | 1,440d/lb (£6/lb; the era's range was £6–10, low end used), London c. 1660 | 1/7.5 | 265.99 | *The Romance of Modern Commerce* (archive.org full text) |

The Munro table is the backbone of the spice re-base: **one market, one year, one currency**, for six
spices and sugar. It is why the spice ladder in the file is internally consistent:

| | pepper | ginger | cinnamon | cloves | mace | saffron |
|---|---:|---:|---:|---:|---:|---:|
| real, d/lb (1438–39) | 18.03 | 12.00 | 24.15 | 35.56 | 36.29 | 182.86 |
| × pepper | 1.00 | 0.67 | 1.34 | 1.97 | 2.01 | 10.1 |
| in game | 37.1 | 30.9 | 42.3 | 50.3 | 50.8 | 105.1 |

Note what this corrects in the old file: it had **cinnamon below cloves/nutmeg** by 2× and
**saffron at 390**, i.e. 13× pepper. The record says saffron was ~10× pepper and cinnamon only ~1.3×.

The gold:silver table (EB1911 vol. 18, "Money", via Wikisource):

| period | 1493–1520 | 1521–44 | 1545–80 | 1581–1600 | 1601–20 | 1621–40 | 1641–60 | 1661–80 | 1681–1700 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| gold : silver | 11.3 | 11.2 | 11.5 | 11.9 | 13.0 | 13.4 | 13.8 | 14.7 | 15.0 |

So the common shorthand "15:1 through most of the period" is true for the **18th century**; through
the game's own period (c. 1500–1650) the ratio was **11–13:1**. The file uses **12:1**; had it used
15:1, with gold fixed at 10,850d/lb, silver would have been 723d/lb instead of 904d/lb.

---

## 4. How the other 328 goods were placed (INFERENCE)

Each of these got a price in pence per pound from its category, then went through the same formula.
The category bands, and what set them:

| category | price band used (d/lb) | placed by |
|---|---|---|
| **grain** (14) | 0.42–1.6 | anchored on wheat 0.73; rye/barley/oats below it, rice/sago above (imported starch) |
| **food** (56) | 0.3–5, plus stimulants | fresh fish 0.6–3 (cheap catch below dried/salted cod); fruit and roots 0.3–2; nuts 2–5; honey 5; dairy 0.35–5; **tea 1,440, coffee 1,000, cacao 80** as the imported hot-drink luxuries; sea cucumber 18 (trepang, the China trade); bird's nests 2,400 (the extreme Chinese luxury) |
| **spice** (22) | 6–183 | the Munro ladder scaled down for cheap relatives: cassia below cinnamon, chillies and coriander at the bottom, nutmeg between cloves and mace, cardamom above cinnamon |
| **medicine** (50) | 3–3,000 | gums and cheap herbs 3–25; dearer roots and barks 40–150; the great aromatics (ambergris, musk, civet, bezoar) 1,800–3,000 |
| **dye** (36) | 4–396 | cheap tannins and earth pigments 4–12; wood dyes 8–10; indigo 60; kermes 60; **cochineal 396** — about 0.44 of a pound of silver per pound, and the dearest dye in the catalogue |
| **metal** (31) | 0.02–904 | gold/silver anchored; quicksilver 24, copper 12, tin 9, iron 1.4, lead 1.3, coal 0.1, and the earths (sand, clay, stone) at 0.02–0.1 |
| **cloth** (24) | 2–240 | fibres 2–12 (wool 12, flax 10, cotton 8, palm fibre 2); fine wools 20–40; vicuña 240; raw silk 120; furs and pelts priced per pelt (beaver 72, sea otter 1,200) |
| **ship-supplies** (35) | 0.1–10 | timber 0.1–0.6; masts and spars 1.2–2.0 (a great mast was worth far more than its weight of timber); naval stores 0.6–1.2; hemp and cordage 8–10 |
| **crafts** (19) | 1–600 | cheap canes and shells 1–15; resins 10–30; feathers and plumes 300–600 |
| **tobacco** (6) | 18–40 | ~2s/lb for ordinary leaf, Cuban and Turkish above it |
| **guns** (2) | 6–24 | saltpetre 24 (strategic), sulphur 6 |
| **drink** (1) | 9 | hops |

**Gems (29) and animals (17) are placed by rank, not by the formula.** They are sold by the piece, not
by the pound, and no per-piece price could be found that would survive review. They were therefore
laid out inside their own class, keeping the catalogue's existing order:

- gems: narwhal horn 650 (sold as unicorn horn), diamonds 640 → rubies/sapphires 600–620 →
  pearls 560–590 → jade/lapis 420–430 → turquoise/onyx 330–380 → coral 140–190 → ivory 45–55.
- animals: war elephants 620 → gyrfalcons 520 → Arabian horses 380 → falcons 280 → horses 260 →
  camels 200 → mules 140 → cattle 70 → sheep 35 → songbirds 12.

The relative prices conventionally given (a sheep about 5s, an ox £2–3, a riding horse £5–10, a war
elephant many times a horse) are reflected in that order, but the absolute numbers are judgement;
no per-animal price is cited above.

---

## 5. Result

- **342 goods re-based. 14 SOURCED, 328 INFERENCE.** `gold` remains exactly 660.00.
- **new_base_value:** min **1.00** (fresh water — the only clamped row), max **660.00** (gold),
  mean **84.19**, median **28.42**. (Old file: min 0.80, max 660.00, mean 78.29.)
- Distribution: **66** goods under 10, **215** between 10 and 100, **61** at 100 or more.

Landmark values:

| good | old | new | why |
|---|---:|---:|---|
| gold | 660.00 | 660.00 | anchor |
| narwhal horn | 540.00 | 650.00 | unicorn horn, the dearest non-gold good |
| diamonds | 540.00 | 640.00 | top gem, just under gold |
| war elephants | 600.00 | 620.00 | top animal |
| silver | 450.00 | **215.73** | 12:1 against gold, compressed to 3.06:1 |
| tea | 4.00 | **265.99** | the era's dearest drink by weight |
| coffee | 4.00 | **225.74** | next below tea |
| saffron | 390.00 | **105.09** | 10× pepper, not 13× |
| silk (raw) | 108.00 | 86.94 | 7–20s/lb |
| cochineal | 270.00 | 148.79 | 33s/lb, the dearest dye |
| nutmeg | 240.00 | 51.82 | between cloves and mace |
| pepper | 30.00 | 37.05 | anchored |
| wheat | 8.00 | 8.75 | anchored |
| iron | 12.00 | 11.73 | £10–14/ton |
| salt | 6.50 | 7.04 | bulk salt |
| timber | 9.50 | 4.29 | bulk timber |
| sand | 6.00 | 1.73 | near-free |

Largest moves (old → new, ×):

```
Tea Leaf            4.00 -> 265.99  x66.5
Coffee Bean         4.00 -> 225.74  x56.4
Cacao Bean          4.00 ->  72.44  x18.1
Gold Dust          53.90 -> 660.00  x12.2
Sea Cucumber        4.00 ->  37.02   x9.3
Cattle              8.00 ->  70.00   x8.8
Andacollo Gold    116.00 -> 660.00   x5.7
Zacatecas Silver   38.60 -> 215.73   x5.6
Cinnamon          120.00 ->  42.26   x0.35
Nutmeg            240.00 ->  51.82   x0.22
Quicksilver       430.00 ->  42.14   x0.10
```

The three "4.00" rows (tea, coffee, cacao) were the file's worst error: the catalogue had put the
age of sail's most profitable plantation and China-trade luxuries at the same price as cabbages.

---

## 6. Sources

1. **Gold : silver ratio, 1493–1700.** *Encyclopaedia Britannica* 1911, vol. 18, "Money", table
   "Ratio of Value of Gold to Silver" (Soetbeer's series). Wikisource:
   https://en.wikisource.org/wiki/Page:EB1911_-_Volume_18.djvu/735
   (read directly; values in §3.)
2. **Spice and sugar prices, London/Oxford 1438–39.** John H. Munro, *Prices of Spices in Antwerp,
   London, and Oxford in 1438-39*, University of Toronto:
   https://www.economics.utoronto.ca/munro5/SpicePrices15thCentToronto2.pdf
   (table read directly: pepper 18.03d, cinnamon 24.15d, ginger 12.00d, cloves 35.56d per lb London;
   mace 36.29d Oxford; saffron 182.86d London; white sugar 16.00d London.)
3. **Silver mint price and wheat prices.** Adam Smith, *An Inquiry into the Nature and Causes of the
   Wealth of Nations*, Book I ch. 11 ("a pound weight of standard silver bullion is coined into
   sixty-two shillings… five shillings and two pence an ounce"; Windsor wheat, 1595–1620:
   best £2 1s 6d 9/12, middle £1 12s 8d 8/9 per nine-bushel quarter).
   https://en.wikisource.org/wiki/The_Wealth_of_Nations/Book_I/Chapter_11
4. **Tea, London c. 1660.** *The Romance of Modern Commerce* (full text, archive.org):
   "The price of the commodity was then from £6 to £10 per pound."
   https://archive.org/stream/romanceofmodernc00newluoft/romanceofmodernc00newluoft_djvu.txt

All other figures in the TSV are **INFERENCE**. The secondary figures that informed several of those
inferences — but which I could not open and verify directly — are named in §7.

---

## 7. Limits: what I will not defend, and the one big compromise

**7.1 The gold:silver ratio is 3.06:1, not 12:1.** This is the file's largest concession and it is
forced by the owner's own scale rule. Silver's true price is 1/12 of gold's, per pound. With gold at
660, silver "should" be 55. But silver is still **1,240×** the price of wheat and **45,000×** the
price of sand; dropping silver to 55 leaves only 55 units of axis for that whole spread, and the
compression would have to become a near-linear one, which (as §1 shows) puts 201 goods on the floor
at 1.00. The alternatives, none of which I took:
(a) raise gold above 660 — ruled out by the owner; (b) put 201 goods at 1.00 — destroys the bulk
trade and the "single digits" band; (c) what I did — keep silver at 216 (still "precious, in the
hundreds") and record the ratio as 3.06. If the owner wants the true ratio more than the catalogue,
this one row is the knob.

**7.2 Cochineal is INFERENCE, not SOURCED.** The figure I used (33s/lb, London 1626) comes from a
secondary report of Lee/Serrano; the source page would not load when I fetched it, so I did not mark
the row SOURCED. If a reviewer can open the source, cochineal can be upgraded.

**7.3 Iron, lead and tin are INFERENCE.** Their prices come from Rogers' *History of Agriculture and
Prices* and the Hammersley thesis (bar iron £10–14/ton 1600–50; lead ~£12/ton; tin 72–102s/cwt
1605–11). Neither document could be read directly in this session, so the rows are not marked
SOURCED. The *ratios* between them (iron ≈ lead, tin ~7× iron, copper ~9× iron) are the ones the
sources agree on and are what the game actually uses.

**7.4 The sources are not all from one decade.** Spices are 1438–39, wheat 1595–1620, tea c. 1660.
Between 1500 and 1600 English prices roughly doubled or trebled, so a single year would shift every
value by a good fraction — but the *ratios* between goods move much less, and ratios are what the
game's price axis cares about. This is a known, stated approximation.

**7.5 Per-piece goods (gems, animals) are not comparable to per-pound goods.** Their placement is by
rank inside their class (§4), not by the formula. A live ox and a pound of opium are not prices on
the same axis, and forcing them onto one would produce absurdities either way.

**7.6 Individual rows I would not defend hard:** nutmeg (no verified 15th/16th-c price; set between
cloves and mace), amber vs Baltic amber (both placed at 400/420; the old file had a 4.5× gap),
platinum and gutta-percha (anachronistic for 1500–1650), ambergris/musk/civet/bezoar/bird's nests
(placed by reputation and by their role as the era's ultra-luxuries, not from a price), and the
iron vs bar-iron split (both at 1.4d/lb; the split was small in this period).

**7.7 What is reliable.** The anchor rows in §3 — gold, silver, the six Munro spices, sugar, wheat
and tea — are read from the sources above and can be checked line by line. The category bands in §4
are defensible but are judgement; the ordering within each band is more reliable than the spacing
between bands.

---

## 8. Reproducing

The transform is one line:

```
new_base_value = clamp(660 * (price_d_per_lb / 10850) ** 0.45, 1, 660)
```

Prices per good are in the `note` column where SOURCED; the INFERENCE rows carry their placement
phrase. Any change to the exponent moves the file non-uniformly: gold stays at 660 whatever the
exponent, a good worth about 1/200 of gold by weight falls by roughly 23% going from 0.45 to 0.50,
and rises by roughly 30% going from 0.45 to 0.40.
