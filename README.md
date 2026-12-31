# FEARLESS WAR ROOM — Cloud9 Kia Tactical Scouting, Fearless Draft & Live 2D Replay Engine

> Built for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2: League of Legends — Macro Scouting & Draft Management System + Bonus: Best AI-Powered Workflow Story).
>
> **Live 1-Click Demo (0 login, 0 API keys):** https://datbugg.github.io/fearless-war-room-c9/
> **Judge Evaluation Guide (1 / 5 / 15 min):** [JUDGES.md](JUDGES.md)
> **JetBrains Air + Junie Case Study:** [AI_SHOWCASE.md](AI_SHOWCASE.md) · **Junie PRs:** [#1](https://github.com/DatBugg/fearless-war-room-c9/pull/1) · [#2](https://github.com/DatBugg/fearless-war-room-c9/pull/2)

## What It Solves
Professional League of Legends coaching staffs face two compounding bottlenecks in **Fearless Draft Bo3/Bo5** series:
1. **The 5-Minute Bookkeeping Trap:** Tracking 30–50 globally burned champions across Games 1–5 while quantifying each opponent player's remaining *comfort pool* ("Comfort Cliff") under stage time pressure.
2. **Fragmented Scouting & VOD Review:** Draft tendencies (`B1`, `R1/R2`, `R5`, Blue/Red side deltas), player combat/economy metrics (`KDA`, `KP%`, `DPM`, `GPM`, `CS/m`, `VSPM`, `FWD%`), and in-game spatial replays live in disconnected spreadsheets and static sites.

**FEARLESS WAR ROOM** unifies the entire coaching workflow into a sub-millisecond deterministic broadcast console tailored for **Cloud9 Kia** (`team_id: 47351`), powered by **728 valid pro series (1,698 games, 44 teams, 157 champions)** across LCK, LEC, LTA, and LCS 2025–2026 from the official GRID dataset.

## Architecture
```text
Official GRID .jsonl.zst Feeds (728 Series, 1,698 Games, includesFullState)
   ├── pipeline/ingest_grid.py       ──▶ src/public/data/warroom_analytics.json (44 teams, 157 champs, H2H, player pro stats)
   └── pipeline/extract_replays.py   ──▶ src/public/data/replays_showcase.json  (6 C9 LCS 2026 games, 15s paths, 30s stats, 7 drakes)
                                                   │
                                                   ▼
                            Deterministic TS Engine (fearlessEngine.ts, 0 LLM calls)
                            • 20-step LoL Esports FSM (BB1..R5) & Global Pick Lockout
                            • Transparent 5-Factor Win Probability & 5v5 Matchup Matrix
                            • Comp Balance Auditor & Role Pinching / Comfort Cliff Tracker
                            • "Under the Hood" Live Telemetry & Invariant Inspector Drawer
```

## Core Modules (4-Step Coaching Workflow)
- **Home Command Overview:** Guided 4-step workflow hub with live GRID telemetry counters and 1-click **Instant Bo5 Demo (G4 R5)**.
- **1. Scouting (Season Aggregate & Interactive Roster):** Team-vs-Team liquid comparison bars across 7+ GRID KPIs, animated **6-Axis Macro Profile Radar**, direct **H2H History vs. Cloud9 Kia**, clickable **5-Player Pro Analytics Table** (expands full 8-champion pools + G3–5 Fearless depth), Draft DNA (`B1`, `R1/R2`, respect bans, synergy pairs), and a **2D Summoner's Rift Early-Game Kill Heatmap** with official Riot turret & objective markers.
- **2. Fearless Draft Simulator (Game 1 → Game 5):** Official 20-step tournament draft sequence (`BB1..R5`), global Fearless pick lockout (while resetting bans across games), **Transparent Live Draft Win Probability** (5 itemized GRID-backed factors), **5v5 Lane Matchup & Comfort Matrix**, animated **Early → Mid → Late Power Curve**, Live Comp Auditor, Role Pinching / Comfort Cliff tracker, and 1-click **Full Demo (G4 R5)**.
- **3. Live 2D Match Replay & 1v1 Duel Inspector:** Real Cloud9 Kia LCS 2026 GRID games with **all 7 elemental dragon icons** (`Infernal`, `Mountain`, `Ocean`, `Cloud`, `Hextech`, `Chemtech`, `Elder`), **22 live standing vs. destroyed turrets**, fading recall-aware pathing trails, **second-by-second Live-Syncing 5v5 Broadcast Box Score**, multi-metric liquid progression charts (`Gold`, `CS`, `XP`, `Damage`), and clickable **1v1 Player-vs-Player Duel Focus** with official Riot item icons & role-filtered timelines.
- **4. Coach Sheet (Stage-Ready War Dossier):** Phase 1/2 **Ban Priority Matrix**, automated **5v5 Strong-Side / Weak-Side Gameplan**, **Full Bo5 Games 1–5 Draft Ledger** (with 1-click Auto-Simulate), and instant **Markdown / JSON / Print-PDF** export.

## Reproducible Benchmarks & Verification
Run `node benchmarks/run_benchmark.mjs` to reproduce across all **43 pro opponents × 4 Bo5 games = 172 full drafts (3,440 draft decisions)**:

| Metric | Naive Global-WR Baseline | FEARLESS WAR ROOM (Deterministic) | Delta |
| :--- | :---: | :---: | :---: |
| **Player Comfort Pool Match** | 23.7% | **72.4%** | **+48.7 pp** |
| **Balanced Comp Rate** *(No AD/AP Skew + Frontline + Engage)* | 37.5% | **98.0%** | **+60.5 pp** |
| **Proven GRID Synergy Duos Activated** | 3 | **113** | **+110 duos** |
| **Illegal Fearless Burn Violations** | N/A | **0 (0%)** | **100% invariant** |
| **Decision Latency (`p50 / p95 / p99`)** | — | **0.031 ms / 0.267 ms / 0.337 ms** | **Sub-millisecond** |

Automated test suite: **`17/17` Vitest tests passing** (`cd src && npm test`).

## Guardrails & Honest Limits
- **100% Deterministic Core (Zero Hallucinations):** Every recommendation, lockout, comp warning, and Win Probability delta is computed deterministically from GRID data in pure TypeScript (`0` LLM calls at draft time), inspectable live via the **`Under the Hood`** drawer.
- **Win Probability Scope:** Our 5-factor Win Probability model is a transparent, calibrated heuristic over GRID 2025–2026 historical win rates, comfort pools, and comp balance—it does **not** claim to predict in-game mechanical outplays, patch hotfixes, or live player form.
- **Replay Showcase Scope:** To keep the zero-install static demo fast (`325 KB`) and strictly compliant with GRID's redistribution rules, `replays_showcase.json` includes 6 representative recent Cloud9 Kia LCS 2026 games (30s stat snapshots interpolated smoothly per second, 15s spatial positions). Any series in the official GRID starter dataset can be extracted locally via `pipeline/extract_replays.py`.
- **Turret Destruction Matching:** Turret fall events are matched spatially to the nearest standing enemy turret on Summoner's Rift (`map11`) when GRID emits `player-destroyed-tower`.

## Quick Start (Reproducible from Official GRID Starter Data)
```bash
# 1. Clone the official GRID starter dataset next to this repository (never commit raw GRID data)
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter && git sparse-checkout set meta lol && cd -

# 2. Generate compact aggregated analytics & 6 Cloud9 Kia deep replays (~20s)
uv run --with zstandard python pipeline/ingest_grid.py
uv run --with zstandard python pipeline/extract_replays.py

# 3. Run unit tests (17/17 Vitest), benchmark, & launch the web app
cd src && npm install && npm test && npm run dev
# In another shell:
node benchmarks/run_benchmark.mjs
```

## Data License Compliance
No raw `.zst`, `.jsonl`, `meta/`, `.parquet`, `.sqlite`, or `.duckdb` files from GRID are committed to this repository. Only code and compact, high-level aggregated demo bundles (`src/public/data/warroom_analytics.json` and `src/public/data/replays_showcase.json`) are included per official hackathon guidelines.
