# FEARLESS WAR ROOM — Cloud9 Kia Tactical Scouting & Draft Engine

> Built for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 2: League of Legends — Macro Scouting & Draft Management System + Bonus: Best AI-Powered Workflow Story).
>
> **Live Demo:** https://datbugg.github.io/fearless-war-room-c9/
> **JetBrains Air + Junie Case Study:** [AI_SHOWCASE.md](AI_SHOWCASE.md) · **Junie PR:** [#1](https://github.com/DatBugg/fearless-war-room-c9/pull/1)

## What It Solves
Professional League of Legends coaching staffs face two compounding bottlenecks in **Fearless Draft Bo3/Bo5** series:
1. **The 5-Minute Bookkeeping Trap:** Tracking 30–50 globally burned champions across Games 1–5 while quantifying each opponent player's remaining *comfort pool* ("Comfort Cliff") under stage time pressure.
2. **Fragmented Scouting:** Draft tendencies (`B1`, `R1/R2`, `R5`, Blue/Red side deltas), player champion pools, and early-game macro telemetry (Voidgrubs vs. Dragons, turret plate focus, jungle scuttle bias, 0–16m kill coordinates) live in disconnected spreadsheets and static sites.

**FEARLESS WAR ROOM** unifies all of them into a single, millisecond-fast tactical console tailored for **Cloud9 Kia** (`team_id: 47351`), powered by **728 valid pro series (1,698 games, 44 teams, 157 champions)** across LCK, LEC, LTA, and LCS 2025–2026 from the official GRID dataset.

## Core Modules
- **Opponent Dossier & Macro Radar:** Head-to-head KPIs, Blue vs. Red side win-rate delta, **Fearless Shift (G1–2 → G3–5)**, Draft DNA (`B1`, `R1/R2`, respect bans, synergy pairs), 5-player comfort pools, and a **2D Summoner's Rift Early-Game Kill Heatmap** from GRID X/Y coordinates.
- **Modular Fearless Draft Simulator (Game 1 → Game 5):** Official 20-step tournament draft sequence (`BB1..R5`), global Fearless pick lockout (while correctly resetting bans each game), **Burn Strategy** alerts, **Live Comp Auditor** (AP/AD damage split, Engage/Frontline/Poke/Scaling/Waveclear warnings), **Role Pinching & Comfort Cliff Tracker**, and a 1-click **Jump to Game 4 Pinch Demo**.
- **30-Second Between-Games Coach Brief:** Instant Markdown/printable tactical sheet built for the 5-minute stage break between maps.

## Quick Start (Reproducible from Official GRID Starter Data)
```bash
# 1. Clone the official GRID starter dataset next to this repository (never commit raw GRID data)
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter && git sparse-checkout set meta lol && cd -

# 2. Generate compact aggregated analytics (~15s across all 728 valid LoL series)
uv run --with zstandard python pipeline/ingest_grid.py

# 3. Run the web app
cd src && npm install && npm run dev
```

## Data License Compliance
No raw `.zst`, `.jsonl`, `meta/`, `.parquet`, `.sqlite`, or `.duckdb` files from GRID are committed to this repository. Only code and compact, high-level aggregated statistics are used.
