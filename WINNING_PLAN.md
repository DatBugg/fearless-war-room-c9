# WINNING PLAN — Cloud9 x JetBrains: Sky's The Limit Hackathon 2026

- **Platform & URL:** Devpost — https://cloud9.devpost.com/
- **Workspace:** `active/2026-12-cloud9-jetbrains/`
- **Public Repo:** https://github.com/DatBugg/fearless-war-room-c9 (MIT License)
- **Live Zero-Install Demo:** https://datbugg.github.io/fearless-war-room-c9/
- **Deadline (Exact + TZ):** `2027-01-12 16:00 GMT-3 (ART)` (11:00 AM PT) | **Packaging Freeze (T-6h):** `2027-01-12 10:00 ART`
- **Eligibility Argentina (Non-Student):** VERIFIED — Official Rules permit international general public entrants including Argentina (registered as `gonzagalante`, solo).
- **Target Tracks & Bonus Arbitrage:**
  - **Primary Track:** Category 2 — League of Legends: Macro Scouting & Draft Management System (**$6,000** 1st / **$2,000** 2nd + GDC 2027 SF trip + 1yr JetBrains All Products Pack + 1yr GRID Premium Media Package)
  - **Bonus Track:** Best AI-Powered Workflow Story (**$1,000** cash) via `AI_SHOWCASE.md` + real **JetBrains Air & Junie** cloud PR workflow.
- **Stage 1 Pass/Fail Gates:**
  - [x] Registered on Devpost & eligible country (Argentina)
  - [x] Public GitHub repo with MIT `LICENSE`
  - [x] Zero raw GRID data (`.zst`, `.jsonl`, `meta/`, `.parquet`, `.sqlite`, `.duckdb`) committed — verified via `git ls-files`
  - [x] Public zero-install HTTPS live demo URL (`https://datbugg.github.io/fearless-war-room-c9/`)
  - [ ] Public/Unlisted YouTube demo video (`<= 3:00`, human-voiced live screencast)

---

## 1. Selected Winning Concept (Checkpoint 2 Approved)

**FEARLESS WAR ROOM** — Cloud9 Kia Tactical Scouting, Global Fearless Bo5 Draft Simulator, Live 2D Match Replay & Stage Coach War Dossier powered by **728 official GRID pro series (1,698 games, 44 teams, 157 champions)**.

### 4-Layer Top-1% Architecture
```text
[1. Official GRID Raw Feeds]  ──▶  [2. Python Telemetry Pipeline]  ──▶  [3. Deterministic TS Engine]  ──▶  [4. Stage Outputs & Replay]
 (728 .jsonl.zst series,            (ingest_grid.py +                    (20-step Fearless FSM,             (Coach War Dossier MD/JSON/PDF,
  includesFullState, X/Y             extract_replays.py ->                5-factor Win Prob, Comp            2D Rift Replay w/ 7 Drakes &
  coords, 7 elemental drakes)        compact aggregated JSON)             Auditor, Role Pinching)            22 Live Turrets, 1v1 Duel)
                                                                                    │
                                                                                    ▼
                                                                     [5. "Under the Hood" Drawer]
                                                                      (Live ms latency, 5/5 active
                                                                       invariants, 0 LLM hallucinations)
```

---

## 2. Hard Gates Status (Pre-Submit Red-Team)

| Gate | Status | Evidence |
| :---: | :---: | :--- |
| `HG-01` Anti-1-Day Sprint | **PASS** | Multi-day dogfooding cycles + `benchmarks/run_benchmark.mjs` (172 Bo5 games / 3,440 steps) + cross-doc audit. |
| `HG-02` Sponsor Indispensability | **PASS (GRID) / STRENGTHEN (JB)** | Core value collapses without GRID `includesFullState` + spatial feeds. JetBrains Air + Junie PR #1 merged (`AI_SHOWCASE.md`); optional PR #2 recommended for Bonus $1,000. |
| `HG-03` Anti-Saturation Wedge | **PASS** | Vertical Cloud9 Kia Fearless Bo5 coaching console + 2D 1v1 replay (zero generic chat/CRUD clichés). |
| `HG-04` Deterministic Trust Layer | **PASS** | Pure TS deterministic invariants (0 LLM hallucinations) + live **Under the Hood** telemetry drawer + 10/10 Vitest. |
| `HG-05` 30s Zero-Install Demo | **PASS** | GitHub Pages HTTPS live demo, 0 login, 0 API keys, 1-click `Instant Bo5 Demo (G4 R5)` from Home. |
| `HG-06` Human-First Live Video | **PENDING (GONZALO)** | `submission/VIDEO_SCRIPT.md` ready (`2:25`, ~360 words, live edge case included). Needs Gonzalo's real human voice recording + YouTube upload. |
| `HG-07` Zero-Contradiction & Hygiene | **PASS** | Cross-audited `README.md`, `AI_SHOWCASE.md`, `JUDGES.md`, `DEVPOST_WRITEUP.md`, `GRID_CHECK_CLEAN`, MIT license. |
| `HG-08` Reproducible Proof & Limits | **PASS** | `node benchmarks/run_benchmark.mjs` (+48.7pp comfort, +60.5pp comp balance, 0.031ms p50) + explicit **Guardrails & Honest Limits** section. |

---

## 3. Explicit AI vs. Human (Gonzalo) Split & Deliverables Checklist

### AI Executed
- [x] Official GRID ingestion pipeline (`pipeline/ingest_grid.py`, `pipeline/extract_replays.py`) — 728 series, 1,698 games, 6 deep Cloud9 replays with 30s per-player timelines & 7 elemental drakes
- [x] Full 5-view Web App (Overview Home, 1. Scouting + 6-Axis Radar + Clickable Pools, 2. Fearless Draft + 5-Factor Win Prob + Power Curve, 3. Live 2D Replay + 22 Live Turrets + Live 5v5 Box Score + 1v1 Duel Focus, 4. Stage Coach War Dossier)
- [x] Live **"Under the Hood"** deterministic telemetry drawer (`HG-04`)
- [x] Automated Vitest suite (`10/10` passing) + Reproducible Benchmark (`benchmarks/run_benchmark.mjs` + `benchmarks/results.json`)
- [x] `JUDGES.md` (1 / 5 / 15-minute evaluation guide)
- [x] Updated `README.md` & `AI_SHOWCASE.md` (zero contradictions)
- [x] `submission/DEVPOST_WRITEUP.md` (~1,100 words, rubric-mirrored, Honest Limits)
- [x] `submission/VIDEO_SCRIPT.md` (2:25 human-voice screencast storyboard + live edge case)
- [x] `submission/screenshots/` (6 crisp 1920×1080 PNGs of live app)
- [x] Deployed live to GitHub Pages (`https://datbugg.github.io/fearless-war-room-c9/`)

### Human (Gonzalo) Actions Remaining
- [ ] Record human-voiced 2:15–2:30 live screencast following `submission/VIDEO_SCRIPT.md` and upload to YouTube (`HG-06`)
- [ ] *(Optional)* Trigger PR #2 in JetBrains Air + Junie to further strengthen the $1,000 Bonus Track (`HG-02`)
- [ ] **HITL Checkpoint 3:** Review populated Devpost draft and explicitly approve final **Submit** before `2027-01-12 16:00 ART`
