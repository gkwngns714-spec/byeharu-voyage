#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════════════════════════
# cache-janitor.sh — keep the Actions cache under budget so main's snapshots are never evicted
# ═══════════════════════════════════════════════════════════════════════════════════════════════
#
# WHY (2026-12-07 23:55 UTC): GitHub gives the repository 10 GB of Actions cache and, past that,
# evicts the LEAST RECENTLY USED entry, whatever its ref. The cache held 9.3-10 GB: ~1 GB
# `world-image-*` / `chain-prefix-*` entries saved by PULL REQUEST runs (refs/pull/N/merge, readable
# by that one PR alone), plus main's ~1 GB `chain-prefix-*` / `growth-house-*` / `world-image-*`.
# The entry evicted was main's ~91 MB Supabase snapshot (`sbdb-*`, scripts/ci/supabase-snapshot.sh),
# small and touched only by PR runs that reach the database, so every PR's disposable-chain then
# failed "no usable applied-chain snapshot". Warm PRs no longer save the big caches (the workflows'
# save steps); this script removes what is left over, and is the guard if that ever drifts.
#
# WHAT IT DELETES (docs/CI.md, "The cache budget"):
#   1. A pull request's caches (any ref but refs/heads/main) when the PR is closed, or when the
#      entry was last used more than PR_MAX_AGE_HOURS ago (default 3).
#   2. `npc-on-*` (one run's merchants-on world, handed to its own shards; npcOn.fixture.ts refuses
#      one older than 90 minutes anyway) created more than NPC_MAX_AGE_HOURS ago (default 3).
#   3. On main, `world-image-*`, `chain-prefix-*` and `growth-house-*`: every entry but the NEWEST of
#      its family, once it has not been used for SUPERSEDED_GRACE_MINUTES (default 60). The newest
#      entry holds the last four prefix lengths (scripts/db/prefix-cache.mjs), which is all a PR or
#      the next main run restores.
#   4. On main, `sbdb-*`: every entry but the newest SBDB_KEEP (default 4) by creation. A PR's
#      `choose` finds the longest kept prefix of its chain; older ones are only shorter prefixes.
#   5. THE BUDGET GUARD: if what remains is still over BUDGET_GB (default 7), a pull request's
#      entries are deleted, least recently used first, until it is not, but never an `npc-on-*` handoff (rule 2
#      ages it out): its shards are still to read it. 2026-12-26: main alone stood at 7.4 GB, so the guard took
#      each PR's 35 MB handoff minutes after it was saved, and #1036's npc shards failed twice on the miss.
#      Main's entries are never
#      deleted by the guard; if main alone is over the budget the run warns and says so.
# It never deletes main's newest entry of any family, and never main's newest SBDB_KEEP snapshots.
#
# USAGE   scripts/ci/cache-janitor.sh            (DRY_RUN=1 prints what it would delete, deletes nothing)
# NEEDS   gh with a token that may write Actions (`permissions: actions: write`), GITHUB_REPOSITORY.
# ═══════════════════════════════════════════════════════════════════════════════════════════════
set -euo pipefail

REPO="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY (owner/name) required}"
PR_MAX_AGE_HOURS="${PR_MAX_AGE_HOURS:-3}"
NPC_MAX_AGE_HOURS="${NPC_MAX_AGE_HOURS:-3}"
SUPERSEDED_GRACE_MINUTES="${SUPERSEDED_GRACE_MINUTES:-60}"
SBDB_KEEP="${SBDB_KEEP:-4}"
BUDGET_GB="${BUDGET_GB:-7}"
DRY_RUN="${DRY_RUN:-0}"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

gh api --paginate "repos/$REPO/actions/caches?per_page=100" --jq '.actions_caches[]' | jq -s '.' > "$tmp/caches.json"

# The open/closed state of every pull request that owns a cache.
echo '{}' > "$tmp/prs.json"
for n in $(jq -r '.[].ref | capture("^refs/pull/(?<n>[0-9]+)/") | .n' "$tmp/caches.json" | sort -un); do
  state="$(gh api "repos/$REPO/pulls/$n" --jq .state 2>/dev/null || echo unknown)"
  jq --arg n "$n" --arg s "$state" '. + {($n): $s}' "$tmp/prs.json" > "$tmp/prs.next" && mv "$tmp/prs.next" "$tmp/prs.json"
done

# One line per entry to delete: "<id>\t<MB>\t<ref>\t<key>\t<why>". Rules 1-4, then the guard (5).
jq -r --slurpfile prs "$tmp/prs.json" \
      --argjson pr_h "$PR_MAX_AGE_HOURS" --argjson npc_h "$NPC_MAX_AGE_HOURS" \
      --argjson grace_m "$SUPERSEDED_GRACE_MINUTES" --argjson sbdb_keep "$SBDB_KEEP" \
      --argjson budget_gb "$BUDGET_GB" '
  def t: sub("\\.[0-9]+"; "") | fromdateiso8601;
  def fam: if   startswith("world-image-")  then "world-image"
           elif startswith("chain-prefix-") then "chain-prefix"
           elif startswith("growth-house-") then "growth-house"
           elif startswith("sbdb-")         then "sbdb"
           elif startswith("npc-on-")       then "npc-on"
           else "other" end;
  now as $now
  | map(. + {fam: (.key | fam), used: (.last_accessed_at | t), made: (.created_at | t),
             main: (.ref == "refs/heads/main"),
             pr: ([.ref | capture("^refs/pull/(?<n>[0-9]+)/")] | .[0].n // null)}) as $all
  # main: the newest entry of each family (by creation), and the newest $sbdb_keep sbdb entries
  | ([$all[] | select(.main)] | group_by(.fam) | map(sort_by(.made) | reverse)) as $mainfams
  | ([$mainfams[] | .[0].id] ) as $newest
  | ([$mainfams[] | select(.[0].fam == "sbdb") | .[:$sbdb_keep][] | .id]) as $sbdbkept
  | [ $all[]
      | . as $c
      | (if .fam == "npc-on" and ($now - .made) > $npc_h * 3600 then "npc-on handoff older than \($npc_h) h"
         elif (.main | not) and .pr != null and ($prs[0][.pr] // "unknown") == "closed" then "pull request #\(.pr) is closed"
         elif (.main | not) and ($now - .used) > $pr_h * 3600 then "pull-request entry unused for over \($pr_h) h"
         elif .main and (.fam == "world-image" or .fam == "chain-prefix" or .fam == "growth-house")
              and ([$newest[] | select(. == $c.id)] | length) == 0 and ($now - .used) > $grace_m * 60
           then "superseded by main'"'"'s newer \(.fam) entry, unused for over \($grace_m) min"
         elif .main and .fam == "sbdb" and ([$sbdbkept[] | select(. == $c.id)] | length) == 0
           then "older than main'"'"'s newest \($sbdb_keep) Supabase snapshots"
         else null end) as $why
      | select($why != null) | . + {why: $why} ] as $rules
  | ([$rules[].id]) as $gone
  | ([$all[] | select(.id as $i | ($gone | any(.[]; . == $i)) | not)]) as $left
  | ($budget_gb * 1073741824) as $budget
  | ([$left[].size_in_bytes] | add // 0) as $total
  # the guard: a pull request'"'"'s entries (never a handoff its shards still wait for), least recently used first, until under the budget
  | (reduce ([$left[] | select((.main | not) and .fam != "npc-on")] | sort_by(.used))[] as $c
        ({total: $total, out: []};
         if .total > $budget then {total: (.total - $c.size_in_bytes), out: (.out + [$c + {why: "over the \($budget_gb) GB budget (pull-request entry, least recently used)"}])}
         else . end)) as $guard
  | ($rules + $guard.out)[]
  | "\(.id)\t\(.size_in_bytes / 1048576 | floor)\t\(.ref)\t\(.key)\t\(.why)"
' "$tmp/caches.json" > "$tmp/delete.tsv"

before_mb=$(jq '[.[].size_in_bytes] | add // 0 | . / 1048576 | floor' "$tmp/caches.json")
freed_mb=$(awk -F'\t' '{s += $2} END {print s + 0}' "$tmp/delete.tsv")
echo "cache: $(jq length "$tmp/caches.json") entries, ${before_mb} MB; deleting $(wc -l < "$tmp/delete.tsv") entries, ${freed_mb} MB$([ "$DRY_RUN" = "1" ] && echo " (DRY RUN: nothing is deleted)")"

while IFS=$'\t' read -r id mb ref key why; do
  [ -n "$id" ] || continue
  echo "  delete ${mb} MB  $ref  $key  — $why"
  if [ "$DRY_RUN" != "1" ]; then
    gh api -X DELETE "repos/$REPO/actions/caches/$id" > /dev/null || echo "::warning::could not delete cache $id ($key); it may already be gone"
  fi
done < "$tmp/delete.tsv"

after_mb=$((before_mb - freed_mb))
main_mb=$(jq '[.[] | select(.ref == "refs/heads/main") | .size_in_bytes] | add // 0 | . / 1048576 | floor' "$tmp/caches.json")
echo "kept: about ${after_mb} MB (main's entries before this run: ${main_mb} MB); budget ${BUDGET_GB} GB of GitHub's 10 GB"
if [ "$after_mb" -gt $((BUDGET_GB * 1024)) ]; then
  echo "::warning title=Cache over budget::main's own entries keep the cache at ~${after_mb} MB, over the ${BUDGET_GB} GB budget; GitHub evicts the least recently used entry past 10 GB (docs/CI.md, The cache budget)"
fi
jq -r '.[] | "  \(.size_in_bytes / 1048576 | floor) MB  \(.ref)  \(.key)"' "$tmp/caches.json" > "$tmp/all.txt"
if [ "$DRY_RUN" = "1" ]; then echo "every entry now:"; cat "$tmp/all.txt"; fi
