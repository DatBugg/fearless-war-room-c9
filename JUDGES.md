# JUDGES EVALUATION GUIDE — FEARLESS WAR ROOM

> **Live Zero-Install Demo (0 login, 0 API keys):** https://datbugg.github.io/fearless-war-room-c9/
> **Public Repository:** https://github.com/DatBugg/fearless-war-room-c9
> **JetBrains Air + Junie Case Study:** [AI_SHOWCASE.md](AI_SHOWCASE.md) · **Junie PRs:** [#1](https://github.com/DatBugg/fearless-war-room-c9/pull/1) · [#2](https://github.com/DatBugg/fearless-war-room-c9/pull/2)

---

## 1-Minute Evaluation Path (Zero Install, Browser Only)
1. Open **https://datbugg.github.io/fearless-war-room-c9/** in an Incognito tab.
2. On the **Home Command Overview**, click **`Instant Bo5 Demo (G4 R5)`**.
   - Instantly simulates Games 1–3 from real Cloud9 Kia & opponent GRID pools (**30 champions permanently Fearless-locked**) and pauses at **Game 4, Step 20 (R5 Counterpick)**.
3. Scroll down to inspect the **Live Draft Win Probability** (transparent 5-factor breakdown), **5v5 Lane Matchup & Comfort Matrix**, **Animated Early → Late Power Curve**, and **Enemy Comfort Cliff**.
4. Click **`3. Match Replay`** → click **`30x`** → click **`Play`** (or press `Space`).
   - Watch real Cloud9 Kia LCS 2026 GRID telemetry: **7 real elemental dragons**, **22 live standing/destroyed turrets**, **animated liquid Advantage curve**, and **second-by-second live 5v5 Box Score**.
   - Click the **`Mid`** row in the Box Score to open the **1v1 Duel Focus Inspector** (dual curves, 6 live liquid bars, official Riot item icons, filtered lane fights).

---

## 5-Minute Deep-Dive Path (Guardrails & Under-the-Hood Proof)
1. **Trigger a Live Deterministic Guardrail:**
   - In **`2. Fearless Draft`**, switch to **Game 4** after clicking `Full Demo (G4 R5)`.
   - Notice all 30 picks from Games 1–3 show a **Lock icon** and are strictly disabled (global Fearless pick lockout), while **bans from Games 1–3 are unlocked** (matching official LoL Esports Fearless rules).
   - Click **`Reset`** on Game 1 and draft 4 AD champions (e.g., `Renekton`, `Vi`, `Yone`, `Ezreal`) — watch the **Live Comp Auditor** immediately fire a red danger guardrail (`Heavy AD — Opponent can stack Plated Steelcaps & Armor`).
2. **Inspect the `"Under the Hood"` Telemetry Drawer:**
   - Click the green **`Under the Hood`** button in the top-right header.
   - Verify live engine latency (`< 1 ms`), **0 external LLM calls / 0 hallucinations**, all **5 active deterministic invariants**, and GRID provenance (`728 series / 1,698 games / 44 teams / 157 champions / 0 raw .zst redistributed`).
3. **Interactive Scouting & Stage Export:**
   - Open **`1. Scouting`** → click any player row in the **5-Player Pro Analytics Table** to expand their full 8-champion Fearless pool & G3–5 depth.
   - Open **`4. Coach Sheet`** → inspect the **Phase 1/2 Ban Priority Matrix**, **5v5 Strong-Side/Weak-Side Gameplan**, **Full Bo5 Ledger**, and click **`Copy MD`** or **`JSON`**.

---

## 15-Minute Technical & Reproducibility Verification
Run our automated unit tests and reproducible 172-game benchmark in 2 commands:

```bash
# 1. Run deterministic Fearless engine test suite (17/17 Vitest)
cd src && npm install && npm test

# 2. Run reproducible 172-game Bo5 benchmark (3,440 draft steps vs. Naive WR Baseline)
cd .. && node benchmarks/run_benchmark.mjs
```

### Key Source Files for Code Inspection
- **Core Deterministic Engine:** `src/src/engine/fearlessEngine.ts` (20-step FSM, Fearless lockout, 5-factor Win Probability, Comp Auditor, Role Pinching, Coach Brief generator)
- **Unit Tests (incl. JetBrains Air + Junie PR #1 & PR #2 coverage):** `src/src/engine/fearlessEngine.test.ts`
- **Live 2D Replay & 1v1 Duel Inspector:** `src/src/components/MatchReplayPlayer.tsx`
- **GRID Ingestion & Deep Replay Extractors:** `pipeline/ingest_grid.py` & `pipeline/extract_replays.py`
- **Reproducible Benchmark Suite:** `benchmarks/run_benchmark.mjs` & `benchmarks/results.json`
- **Data License Check (0 raw GRID files committed):**
  ```bash
  git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|^meta/' || echo "CLEAN"
  ```
