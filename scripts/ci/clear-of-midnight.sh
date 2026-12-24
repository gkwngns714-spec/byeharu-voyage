#!/usr/bin/env bash
# clear-of-midnight.sh MINUTES: the NIGHTLY from-zero apply of the chain must not cross 00:00 UTC. If midnight is MINUTES
# away or less, wait here until 00:05 UTC; otherwise start now. The workflows call it for the schedule only: a pull
# request, a push and a run started by hand are never held.
#
# WHY (2026-12-24): some frozen self-asserts read the wall clock, and a scene that starts before midnight UTC and steps
# past it fails. 0418 spends the pirates' daily room at "now" and builds again ten minutes on; from 23:50 UTC that second
# step is the next day, whose room is whole, so the head fleet is built and not the roster's next. It failed the nightly
# net twice, applied at 23:52:03 (chain baseline 50691154435, 2026-12-20) and at 23:53:00 (migrations 51461127828,
# 2026-12-23), and passed every night it ran at another hour. Applied migrations are frozen, and GitHub starts a
# schedule 4 to 20 hours late, so no cron line keeps a run off midnight: the run itself looks at the clock.
#
# MINUTES is how long the apply may take (the job's own limit), so a run that starts is over before midnight.
# NOW_S (a test): seconds since the epoch to judge by; with it the script says what it would do and sleeps nothing.
set -euo pipefail
window_min="${1:?usage: clear-of-midnight.sh MINUTES}"
now="${NOW_S:-$(date -u +%s)}"
left=$(( 86400 - now % 86400 ))
if [ "$left" -gt $(( window_min * 60 )) ]; then
  echo "midnight UTC is $(( left / 60 )) min away, more than the $window_min min this apply may take: start now"
  exit 0
fi
wait_s=$(( left + 300 ))
echo "::notice title=Waiting for midnight UTC::midnight UTC is $(( left / 60 )) min away and the apply may take $window_min min: waiting $(( wait_s / 60 )) min, until 00:05 UTC"
if [ -n "${NOW_S:-}" ]; then echo "would sleep $wait_s s"; exit 0; fi
sleep "$wait_s"
echo "it is $(date -u +%H:%M) UTC: start now"
