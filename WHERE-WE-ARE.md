# DeenTogether — where we are (30 Dec 2026)

Written for the Claude session that opens this repository on the owner's new
machine. On 30 Dec 2026 the owner backed everything up and moved from
Windows to Linux. This file is the state of the
project at that moment and how it got there.

Read `CLAUDE.md` first — it holds the rules for working on this app and none
of it is repeated here. Then `deploy/HANDOFF.md` (how the app moved to the
VPS) and `deploy/README.md` (the full procedure, in Bangla).

**About the history below:** the old Claude Code conversations for this
project were no longer on the laptop when this was written (only the backup
session itself), and this project had no saved memory files. The history is
therefore rebuilt from the commit log, whose messages were written at the
time and are detailed. `git log` is the full record; this is the summary.

---

## State on 30 Dec 2026

- **Nothing is in progress.** `main` was clean and equal to `origin/main` at
  `dd29d37`. No stashes, no unpushed commits, no half-done feature.
- **Production** is `https://deen.raselmridha.com`, Docker on the owner's VPS
  at `/opt/deen`. Whether the VPS is on `dd29d37` was **not checked** on this
  day (the VPS was not reachable from the backup session). First thing to do
  on the VPS: `cd /opt/deen && git log -1 --oneline`.
- **Last commit, 1 Nov 2026:** nothing has changed in the two months since.
- **This branch**, `backup/2026-12-30-before-linux`, is `main` plus this file.
  Merge it into `main` or just keep reading it from here.

## What the app is

DeenTogether (দ্বীন টুগেদার) is a private Islamic practice tracker for exactly
two people, the owner and his wife. Next.js app in `namaz-hisab/namaz-hisab/`
(the root `package.json` only forwards to it), Postgres 18, web push,
offline-first with a service worker.

What it does today: the five daily prayers with fines and a monthly
settlement between the pair; tahajjud tally; Quran reader by surah and by juz
with Bangla transliteration, tajweed colouring and recitation audio; duas in
categories; amols by date; a daily quiz built from hadith (23,795 questions);
prayer-time notifications; pairing with a partner, a private dashboard, and
drawing on the partner's screen; a qibla compass; a recitation course.

## History, in the order it happened

**9–10 Sep 2026 — built, on Vercel + Neon.** First commit, renamed to
DeenTogether, then in two days: Quran reading, daily quiz, duas, amols,
pairing and the dashboard; Bangla-script pronunciation for Quran and duas;
per-ayah recitation with a choice of reciter; quiz rebuilt from hadith
instead of the Quran; offline mode; reminders and an install button;
notifications at each waqt; a lite mode for a low-end phone; reading by juz.

**26 Sep 2026 — moved off Vercel to the VPS.** The app was restructured to
run from the repository root, got a Docker stack (`deploy/`), was fitted
behind the finance app's nginx on a machine shared with two other sites, and
the domain changed from `deen-together.hellonizam.com` to
`deen.raselmridha.com`. The database moved from Neon to a `postgres:18`
container. Same day: the recitation course, drawing on the partner's screen,
`update.sh` (one-command deploy that takes a dump first), the "unwritten
prayer on a past day counts as missed" rule with the monthly settlement, and
the fix that makes `gate.user.id` a number. Every trap found that day is in
`CLAUDE.md`.

**5 Oct 2026 — tahajjud** (`e7f3699`). A tahajjud card and page: tally,
streaks, calendar, the niyyah, how to pray it, duas for after it. Stored as
`tahajjud: true` in the existing day record, deliberately outside `PRAYERS`
so it can never fine anyone. Seven new duas.

**1 Nov 2026 — Quran Bangla transliteration and tajweed** (`dd29d37`), the
last change. The transliteration now reads like printed Bangladeshi Qurans;
on the Quran pages it is coloured by how long to hold each sound, with a
legend and a setting to turn it off. The Quran reopens where it was left, can
auto-play ayah after ayah; a qibla compass; Sayyidul Istighfar added. Nothing
new in the database — position and preferences stay on the phone.

## Known loose ends

- The `e7f3699` message records that the transliterator mistook an alif-lam
  inside a word for the article in about 1,150 Quran words ("bihalalika" came
  out "bihalalka"). `dd29d37` rewrote `lib/uccharon.js` heavily a month later
  and does not say whether that fault went with it. **Check before assuming
  either way.**
- Off-machine copies of the database backups are the owner's to pull; see
  "Backups" in `CLAUDE.md`.

## What is NOT in git, and where it is

The repository is **public**. These never go in it.

| Thing | Where it lives |
|---|---|
| `deploy/.env` (VAPID private key, `CRON_SECRET`, DB password) | `/opt/deen/deploy/.env` on the VPS — the copy that matters. The laptop copy was put in the owner's backup zip. |
| Live database | `deentogether-db-1` on the VPS, own volume. |
| Daily dumps | `/opt/deen/deploy/backups/auto/` on the VPS, last 14 kept. |
| Pre-move Neon dump of 26 Sep 2026 | The owner's backup zip (`backups/2026-09-26_0529/`); Neon itself still holds the same data. |

## Setting up on the new machine

```bash
git clone https://github.com/RaselMridha792/Islamic-amol-web-app.git
cd Islamic-amol-web-app
git checkout backup/2026-12-30-before-linux     # or main; they differ by this file
# put deploy/.env back from the backup zip, or copy it from the VPS
docker network create hellonizam-edge
cd deploy
docker compose up -d --build db
./restore.sh <path-to>/neondb.dump --yes        # or a fresh dump from the VPS
docker compose up -d --build
curl -s http://127.0.0.1:3000/api/auth/me       # {"cloud":true,"user":null}
```

The scripts in `deploy/` are bash and were being run from Git Bash on
Windows; on Linux they run as they are.
