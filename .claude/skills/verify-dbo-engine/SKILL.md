---
name: verify-dbo-engine
description: Launch DBO Idle Engine v3 (engine-v3/, Node + PostgreSQL, Polish browser UI at /play) on an isolated local stack and drive it in the real browser like a player, with screenshots and DB proof. Use after any change in engine-v3/ (src, public, migrations) before calling it done, or when asked to run, click through or screenshot the Enginev3 game.
---

# Verify DBO Engine v3

The game is `engine-v3/`: a Node server (`src/server.mjs`) with PostgreSQL, serving the player client at `/play` (`public/play.html` + `public/play.mjs`). Everything a player does goes through REST `/api/v1` with a Bearer session. Unit tests (`npm test`) do not replace this; this skill shows the change working the way a player sees it.

All commands use the Bash tool (Git Bash on Windows works). Shell state does not survive between Bash calls, so start **every** call with this prefix (it also fixes the cwd, which may be `engine-v3/`):

```bash
cd "$(git rev-parse --show-toplevel)" && S=.claude/skills/verify-dbo-engine/scripts
```

The blocks below assume it; paths like `engine-v3/...` and `evidence/...` are relative to the repo root.

## Isolation (read first)

- Postgres comes from `engine-v3/compose.yaml`, but always under compose project `dbo-verify`, container `dbo-verify-postgres`, published on `127.0.0.1:55432`. Never run `docker compose` in `engine-v3/` without `-p dbo-verify...`: the default project may be the user's own dev database.
- The server listens on `127.0.0.1:3100` (not 3000, the user's usual dev port).
- Parallel instances: export three variables before every script call, one set per instance:

  | Variable | Default | Example second instance |
  | --- | --- | --- |
  | `DBO_VERIFY_PROJECT` | `dbo-verify` | `dbo-verify-2` (must be `dbo-verify` or `dbo-verify-<suffix>`) |
  | `DBO_VERIFY_PG_PORT` | `55432` | `55433` |
  | `DBO_VERIFY_PORT` | `3100` | `3101` |

  Container (`<project>-postgres`), volume, network and the server marker (`<project>-server`) all follow the project name, so cleanup of one instance never touches another.
- One instance per project name. If `launch.sh` says the container already exists, run `doctor.sh`; reuse it only if every check passes and it is yours, else `cleanup.sh`.
- The DB password `verify-disposable-only` is a throwaway value for this local container, like CI's `ci-disposable-only`. Never point these scripts at another database.

## Base for other `verify-dbo-*` skills

Other verification skills for Engine v3 (one per app area) start from this one instead of repeating it:

1. Launch, Doctor and Cleanup: call `bash .claude/skills/verify-dbo-engine/scripts/{launch,serve,doctor,cleanup}.sh` exactly as below, with the variables above when sessions run in parallel.
2. Account and character: follow [`features/auth.md`](features/auth.md), [`features/create-character.md`](features/create-character.md) and [`features/enter-game.md`](features/enter-game.md); GM via `tools/grant-gm.mjs` as in Drive.
3. Evidence: same rules and folder layout as in Evidence below.

A child skill only adds its own `features/` map and gotchas. Change shared launch behaviour here, not in a copy.

## Launch

1. Prepare the stack (Docker up check, Postgres, `npm install`, `npm run build`, all migrations into an empty DB). Takes ~30 s warm, longer on the first image pull:

   ```bash
   bash $S/launch.sh
   ```

2. Start the server with the Bash tool's `run_in_background: true` and note the task id:

   ```bash
   bash $S/serve.sh
   ```

   It runs `node src/server.mjs dbo-verify-server` with `PORT=3100 DBO_WORLD_RUNTIME=staging DBO_WORLD_LAB=1`, the same runtime as compose's `staging` profile and `test/staging-smoke.mjs` (mode `lab`, all modules enabled, world runtime on).

3. Ready means usable: `bash $S/doctor.sh` exits 0. That includes `/api/v1/ready` = 200 and `/api/v1/runtime` with `databaseReady: true` and `mode: "lab"`. The server logs `DBOidle API listening on 127.0.0.1:3100` within a few seconds.

Optional API-level sanity (creates two throwaway accounts): `node engine-v3/test/staging-smoke.mjs http://127.0.0.1:3100`.

## Doctor

One read-only command; run it first whenever anything looks off:

```bash
bash $S/doctor.sh
```

It checks: Docker daemon, `dbo-verify-postgres` healthy and labelled project `dbo-verify`, applied migrations equal the files in `engine-v3/migrations/` (right build), port 3100 held by a process whose command line carries the marker `dbo-verify-server` (ours), `/ready` and `/runtime`, and prints the git revision plus uncommitted file count (the server runs the working tree; restart `serve.sh` after editing `src/`, rebuild with `npm run build` after editing `src/domain/*.ts`; `public/` is served with `no-cache`, a reload is enough).

If port 3100 is held without the marker, it is not ours: do not drive it, do not kill it, pick another `DBO_VERIFY_PORT`.

## Drive

Use the built-in browser (`mcp__Claude_Browser__*`): `preview_start` with `url: http://127.0.0.1:3100/play`, then `read_page` (`filter: interactive`) / `find` for refs, `form_input` to set fields, `computer` `left_click` with `ref`, `javascript_tool` to read a status text, `computer` `screenshot` for evidence. Prefer element ids and visible Polish labels over coordinates.

Test account (created by you in the local DB, nowhere else): login `verify_<topic>` (pattern `[A-Za-z0-9_]{3,32}`), password of 8+ characters such as `verify-local-pass-1`. Give it GM before logging in when the journey needs it:

```bash
(. $S/env.sh && cd "$ENGINE" && node tools/grant-gm.mjs verify_<topic>)
```

Read-only DB view for side-effect proof:

```bash
(. $S/env.sh && docker exec "$PG_CONTAINER" psql -U dboidle -d dboidle -c "<SELECT ...>")
```

The feature map in [`features/README.md`](features/README.md) lists the journeys with exact handles. Golden path in one line: `/play` → `Rejestracja` → `Utwórz konto` → `Zaloguj` → `+ Nowa postać` → race `Wybierz Saiyan` + `#creatorName` → `Rozpocznij` → `Wejdź do gry` → left menu `#nav`.

## Evidence

Put everything for one run in `evidence/<YYYY-MM-DD>-<topic>/` at the repo root (git-ignored via `/evidence/`, never deleted by cleanup).

- Screenshots: each browser `screenshot`/`zoom` result names its file (`source: ...tool-results/...jpg`). Copy it with `cp` into the evidence dir under a numbered name (`03-creator-saiyan.jpg`). Take one before the action and one of the resulting state.
- Status text: read it with `javascript_tool` (`document.getElementById('gmMailStatus').textContent`) and keep it in the report.
- Side effects: save a `psql` read of the rows the action wrote (`> 10-db-state.txt`). A status message alone is not proof.
- Context: `curl -s http://127.0.0.1:3100/api/v1/runtime > 00-runtime.json` and `git rev-parse HEAD > build-revision.txt`.

Proof standard: go through the real UI (no direct API calls or DB writes to make the journey pass; `grant-gm.mjs` is the only sanctioned setup step, it is the operator's own tool). Capture the action and the resulting state. Verify the stored side effect alongside the screen. If a precondition is missing, report the journey as failed with the reason; never weaken it.

## Cleanup

1. Stop the server: `TaskStop` with the `serve.sh` task id. If the id is lost, `cleanup.sh` does it.
2. Tear down:

   ```bash
   bash $S/cleanup.sh
   ```

   It kills only the process listening on `$DBO_VERIFY_PORT` (3100) whose command line carries `<project>-server`, then `docker compose -p <project> -f engine-v3/compose.yaml down -v --remove-orphans` (container, network and the `<project>_dboidle_pg` volume), and fails if anything labelled with that project is left. It never kills by process name and never touches `evidence/`.
3. Close the browser tab you opened (`tabs_close`).
4. Confirm `ls evidence/<dir>` still lists your files.

Run cleanup after every failed attempt too, so broken runs do not strand the port or the container.

## Helpers

| Script | What it does |
| --- | --- |
| `scripts/env.sh` | Sourced: ports, project name, `DATABASE_URL`, `listener_pid`, `cmdline`. |
| `scripts/launch.sh` | Preflight (Docker, free ports, no leftover container), Postgres via `compose run --publish`, deps, build, migrations. |
| `scripts/serve.sh` | Foreground server with the marker; run in background. |
| `scripts/doctor.sh` | Read-only health check, exit 0 only if all pass. |
| `scripts/cleanup.sh` | Stops our server and the `dbo-verify` compose project. |

## Gotchas

Found while proving this skill on Windows 11 + Docker Desktop (Compose v2.23):

- Docker Desktop may be installed but stopped: `docker` then fails with `open //./pipe/docker_engine: The system cannot find the file specified`. Start Docker Desktop, wait for `docker info`, retry. If Docker cannot run, stop and report it; there is no supported Docker-less path.
- `compose.yaml` publishes Postgres on a fixed `127.0.0.1:5432`, which other projects' containers often hold. Compose older than 2.24 has no `!override` to replace a port list, so `launch.sh` uses `docker compose run --publish` (it skips service ports). `down -v` still removes that one-off container.
- `npm install` writes an untracked `engine-v3/package-lock.json` (the repo has none). `launch.sh` passes `--package-lock=false`.
- Postgres "healthy" uses `pg_isready` over the socket and can pass while the image's init server is still running; `launch.sh` retries migrations over TCP.
- Registration does not log in: it shows `Konto utworzone. Teraz się zaloguj.` in `#message`, keeps the login in `#username` and clears the password. Fill `#password` again and click `Zaloguj`.
- Roles are read when the roster loads. Run `grant-gm.mjs` before logging in, or log out and in again, otherwise the `GM` menu item is missing.
- Only `Saiyan` and `Ziemianin` can be created; other races show `Wkrótce` and are disabled.
- Many panels re-render on every change: refs go stale (`ref is stale (element removed)`). Re-run `find` after each click that changes the view.
- The built-in browser viewport changed from 1024x768 to about 885x1241 after the character creator opened; coordinates from an older screenshot are wrong. Click by `ref`.
- `find` also returns hidden elements of other pages: `Rozpocznij` matched the creator's submit plus `Rozpocznij trening` and others. Pick the ref whose role/type fits (`button "Rozpocznij" type="submit"` in the creator).
- Use `form_input` (replaces the value) rather than typing into fields that may already hold text.
