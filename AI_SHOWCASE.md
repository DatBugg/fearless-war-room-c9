# AI-Powered Workflow Story — Building FEARLESS WAR ROOM

> **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026**
> Target: **Category 2 (League of Legends — Macro Scouting & Draft Management)** + **Best AI-Powered Workflow Story ($1,000 Bonus)**

## 1. The Coaching Problem We Set Out to Solve
Before writing a single line of application code, we researched how Tier-1 professional League of Legends coaching staffs (including frameworks popularized by Cloud9's own analytical heritage, VeigarV2, Peter Dun, and LS) prepare for **Bo3/Bo5 Fearless Draft** series.

We identified four concrete friction points in real pro coaching rooms:
1. **The 5-Minute Bookkeeping Trap:** Tracking 30–50 globally burned champions across Games 1–5 in Google Sheets while identifying which enemy player is hitting a *"Comfort Cliff"*.
2. **Disconnected Macro & Draft Data:** Draft win-rates live in one tool, early-game objective/plate telemetry in another, and VOD pathing in a third.
3. **Blind Scoring Algorithms:** Generic draft simulators ignore live team composition gaps (AP/AD damage split, lack of Frontline/Engage, early-vs-late scaling curves).
4. **Slow Post-Game VOD Review:** Coaches need to jump straight to key moments (Kills, Voidgrubs, Dragons, Barons, Gold swings) and inspect individual jungle/support pathing without scrubbing 35-minute raw recordings.

---

## 2. How JetBrains & Agentic AI Accelerated the Architecture
Building a full-stack esports telemetry platform + interactive 2D replay engine + Fearless Draft simulator in a single sprint required tight coordination across **Python data engineering** and **TypeScript/React UI systems**:

1. **System-Wide Planning & Parallel Streaming Pipeline (Python):**
   - Designed a zero-redistribution, streaming `.jsonl.zst` ingestion pipeline (`pipeline/ingest_grid.py`) using `ProcessPoolExecutor` across **728 valid GRID pro series (1,698 games, 44 teams, 157 champions)** — completing full-corpus aggregation in **~17 seconds** while strictly keeping raw GRID feeds outside Git.
   - Built `pipeline/extract_replays.py` to sample 10-player `(x, y)` coordinates, team gold trajectories, and objective timestamps (Kills, Voidgrubs, Rift Herald, Dragons, Barons, Towers) with strict Nexus-explosion cutoff (`team-won-game`) to eliminate post-game intermission artifacts.
2. **Deterministic Pro-Coaching Draft Engine (`src/src/engine/fearlessEngine.ts`):**
   - Modeled the exact **20-step LoL Esports tournament draft sequence (`BB1..R5`)**, global Fearless pick lockouts (with per-game ban resets), **Burn Strategy** warnings, **Live Comp Auditor**, **Role Pinching & Comfort Cliff** telemetry, and **Early/Mid/Late Match Evolution Forecasting** — all executing in `< 5ms` client-side with zero LLM latency.
   - Verified every rule invariant (20-step sequence, Fearless lockout vs. ban reset, CRITICAL pinch thresholds, heavy-AD armor warnings, GRID duo synergy detection) with an automated **Vitest** test suite (`fearlessEngine.test.ts`).
3. **Iterative Visual Craft & Broadcast UI (TypeScript + React + Tailwind v4):**
   - Iterated rapidly from functional prototype → **Riot Data Dragon `16.24.1` champion portraits & splash art** → **broadcast color-graded Summoner's Rift tactical map** (`feColorMatrix` obsidian-sapphire styling) → **recall-aware fading comet-tail player pathing** (auto-breaking trails on `> 2,800`-unit Recall/Teleport jumps) → **live objective respawn timers** and **dynamic timestamped Coach Calls**.
4. **JetBrains Tooling Integration (JetBrains Air Cloud + AI Coding Agent Junie):**
   - Connected `DatBugg/fearless-war-room-c9` directly to **JetBrains Air** (`air.jetbrains.cloud`) via the official JetBrains Air GitHub App with zero local IDE overhead.
   - Delegated iterative feature + invariant test engineering directly to **Junie**:
     - **PR #1** ([`pull/1`](https://github.com/DatBugg/fearless-war-room-c9/pull/1)): `Add Replay Keyboard Shortcuts and Forecast Edge-Case Tests` (`Space` / `ArrowLeft` / `ArrowRight` / `R` playback controls in `MatchReplayPlayer.tsx` + edge-case Vitest specs for `forecastMatchEvolution`).
     - **PR #2** ([`pull/2`](https://github.com/DatBugg/fearless-war-room-c9/pull/2)): `test: add Bo5 Fearless invariants and guardrail regression specs` (+78 lines in `fearlessEngine.test.ts` verifying full 20-slot tournament FSM, multi-game Bo5 Games 1–5 Fearless lockout with side swaps, and parameterized recommendation safety across Phase 1/2 bans & picks — bringing the suite to **17/17 passing Vitest tests**).

![JetBrains Air running Junie cloud task on FEARLESS WAR ROOM](docs/jetbrains-air-junie.png)

---

## 3. Measurable Impact of the AI-Assisted Workflow
- **Data Ingestion Speed:** 728 compressed GRID series (1,698 games, 44 teams, 157 champions) processed into a compact 392 KB aggregated analytics bundle + 325 KB deep replay bundle in **~20 seconds**.
- **Verified Benchmark Gains (`node benchmarks/run_benchmark.mjs`, 172 Bo5 games / 3,440 steps):**
  - **72.4%** Player Comfort Pool Match vs. 23.7% Naive WR Baseline (**+48.7 pp**).
  - **98.0%** Balanced Composition Rate vs. 37.5% Naive Baseline (**+60.5 pp**).
  - **113** Proven GRID Synergy Duos activated vs. 3 Baseline (**37.7×**).
  - **0.031 ms p50 / 0.267 ms p95** deterministic decision latency with **\$0 runtime API cost** and **0%** Fearless burn violations.
- **Automated Verification:** **17/17 Vitest unit tests passing** (`cd src && npm test`), including Junie's **PR #1** ([pull/1](https://github.com/DatBugg/fearless-war-room-c9/pull/1)) and **PR #2** ([pull/2](https://github.com/DatBugg/fearless-war-room-c9/pull/2)).
- **Strict License Compliance:** Automated `.gitignore` + `git ls-files` guardrails ensure zero raw `.zst`, `.jsonl`, or `meta/` files ever touch Git history.
