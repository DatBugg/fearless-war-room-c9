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
   - Delegated real feature + test engineering to **Junie** (`Add Replay Keyboard Shortcuts and Forecast Edge-Case Tests`: adding `Space` / `ArrowLeft` / `ArrowRight` / `R` playback controls to `MatchReplayPlayer.tsx` + edge-case Vitest specs for `forecastMatchEvolution`, verified via `npm test && npm run build`).

![JetBrains Air running Junie cloud task on FEARLESS WAR ROOM](docs/jetbrains-air-junie.png)

---

## 3. Measurable Impact of the AI-Assisted Workflow
- **Data Ingestion Speed:** 728 compressed GRID series (~1,698 games) processed into a 349 KB aggregated analytics bundle in **17.6 seconds**.
- **Zero-Latency Coaching UX:** Draft recommendations, Comfort Cliff checks, and Match Evolution forecasts run in **< 5ms** in the browser with **\$0 runtime API cost**.
- **Strict License Compliance:** Automated `.gitignore` + `git ls-files` guardrails ensure zero raw `.zst`, `.jsonl`, or `meta/` files ever touch Git history.
