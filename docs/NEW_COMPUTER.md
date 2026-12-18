# Working on byeharu-voyage from another computer

Everything needed is in two GitHub repos and the owner's logins. Nothing has to be copied from the old PC.

| What | Where it lives |
|---|---|
| Code, migrations, docs, **the live work list** (`docs/WORK_QUEUE.md`), deploy script, ops harness | this repo, `gkwngns714-spec/byeharu-voyage` |
| Claude's memory: the owner's rules, resume anchors, recorded mistakes | `gkwngns714-spec/claude-memory` (private); see its `SETUP.md` |
| Supabase access, GitHub access | the owner's own logins (never in a repo) |

## One-time setup (Git Bash on Windows)

You need Node 22+ (match the CI version), Git, the GitHub CLI and Claude Code.

```bash
# 1. GitHub
gh auth login

# 2. The game
mkdir -p ~/dev && cd ~/dev
git clone https://github.com/gkwngns714-spec/byeharu-voyage.git
cd byeharu-voyage && npm ci

# 3. Supabase (the LIVE project, byeharu-voyage, Seoul). The login opens a browser; link asks for the database password.
npx --yes supabase@2.120.0 login
npx --yes supabase@2.120.0 link --project-ref olaquvizoavjeiricyxk

# 4. The deploy script, at the path the memory and the queue name
mkdir -p ~/bin && cp scripts/ops/bv-deploy.sh ~/bin/ && chmod +x ~/bin/bv-deploy.sh

# 5. Optional: .env.local makes localhost talk to the cloud (LIVE) instead of local PGlite.
#    VITE_SUPABASE_URL=https://olaquvizoavjeiricyxk.supabase.co
#    VITE_SUPABASE_ANON_KEY=<from: npx supabase@2.120.0 projects api-keys --project-ref olaquvizoavjeiricyxk>
#    Without it, `npm run dev` runs a private local world (see memory: byeharu-voyage-canary-world).
```

Then set up Claude's memory as `claude-memory/SETUP.md` says.

**Start Claude Code from the same folder every time.** The memory folder's name comes from the working folder. On the old PC that is `C:\Windows\System32` → `C--Windows-System32`. Either start from the same path, or clone the memory into the slug of the folder you use.

## Resume from 2026-12-15

The old PC was shut down on purpose. The live game runs on Supabase and GitHub Pages and needs no PC. All unfinished work is on GitHub.

**A new PC:** do "One-time setup" above first, then the memory as `claude-memory/SETUP.md` says. **A PC that has worked on this before:** start here.

1. Update both repos and check the logins (Git Bash; use the folder where the game lies on that PC):

```bash
cd ~/dev/byeharu-voyage 2>/dev/null || cd ~/byeharu-voyage
git status -sb && git pull --ff-only && npm ci
gh auth status
npx --yes supabase@2.120.0 db query --linked "select max(version) from supabase_migrations.schema_migrations"
gh pr checks 1020
```

Expect head 20260818000583 (0584 once #1020 is deployed).

2. Update Claude's memory: `git pull` in the memory folder (`SETUP.md` says where it is). On a PC whose memory folder is not a clone, pull `~/claude-memory` and copy the new files in. Check that `MEMORY.md` names `byeharu-voyage-resume-2026-12-15.md`.
3. Start Claude Code in the usual folder and say: **continue byeharu-voyage**. It reads the top HAND-OFF block of `docs/WORK_QUEUE.md`, which lists the exact order.
4. To pick up an unfinished branch, give it its own worktree (the branch is already on GitHub):

```bash
git fetch origin
git worktree add ~/dev/wt-ux-b4 ux-b4-doors      # also: ~/dev/wt-ux-b5 ux-b5-trade, ~/dev/wt-ux-b8 ux-b8-fleets
```

Then link or install `node_modules` there as `CLAUDE.md` says.

**`bv-deploy.sh` expects the game at `~/dev/byeharu-voyage`.** If it lies elsewhere, change that path in your `~/bin` copy.

**Before leaving a PC:** commit and push every branch (unfinished work as "WIP ... UNVERIFIED"), update the HAND-OFF block, push the memory repo, and check `git log --branches --not --remotes` for today's work.

## Resuming

1. Open Claude Code and say "continue byeharu-voyage". It reads `docs/WORK_QUEUE.md` and the newest `RESUME` memory, then picks up the queue.
2. Background agents and timers from the old PC do **not** move over. Anything listed "in progress" in the queue that has no open PR is restarted from the queue entry. An open PR is picked up as is.
3. The 10-minute status reminder is per session; Claude recreates it.

## Rules that still apply on any machine
- Deploy only with `~/bin/bv-deploy.sh <pr>`. It merges only after the push lands. Migrations go in strict number order.
- Prod is read-only for checks: `begin transaction read only`, and only `provolatile` 's'/'i' functions.
- Headless browsers only when the owner is using that PC.
