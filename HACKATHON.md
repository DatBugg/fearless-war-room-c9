# Cloud9 x JetBrains: Sky's The Limit Hackathon 2026

## 1. Metadata
- **Platform:** Devpost
- **Official URL:** https://cloud9.devpost.com/
- **Target Category:** **Category 2 — League of Legends (Macro Scouting & Draft Management)**
- **Bonus Target:** **Best AI-Powered Workflow Story ($1,000 cash)**
- **Prize Pool:** $25,000 USD cash + GDC 2027 trips
  - Category 2 — 1st Place: **$6,000 cash + GDC 2027 Festival Pass (flight + 5 nights hotel in SF) + JetBrains All Products Pack + $100 Cloud9 Store**
  - Category 2 — 2nd Place: **$2,000 cash + JetBrains All Products Pack + $100 Cloud9 Store**
  - Bonus: **$1,000 cash** (Best AI-Powered Workflow Story)
- **Deadline:** **2027-01-12 16:00 GMT-3 (ART)** (11:00 AM PT)
- **Judging Period:** 2027-01-27 20:00 ART – 2027-02-03 20:00 ART
- **Winners Announced:** ~2027-02-08 17:00 ART

## 2. Eligibility (Argentina)
- **Status:** `VERIFIED`
- Open globally to individuals (age of majority+) and teams; excludes Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea, and OFAC-sanctioned regions. Argentina is eligible.

## 3. Core Requirements & Data Rules
- **Zero local ML training** (structured GRID esports JSONL.zst telemetry + lightweight web/cloud stack).
- **GRID Esports Data Repo:** `https://github.com/cloud9esports/stl-hackathon-2026-grid-starter` (sparse checkout `lol` + `meta/`, **745 LoL series / 1,741 games** across LCK, LEC, LTA, LCS 2025–2026; Cloud9 appears as `Cloud9 Kia`).
  - **CRITICAL DATA RULE:** NEVER commit `.zst`, `.jsonl`, `meta/`, `.parquet`, `.sqlite`, `.duckdb`, or derived CSV extracts of GRID data to the project repo. Keep strictly `.gitignore`d.
  - **Known data caveats:** 18 LoL series have `valid: false` (`session_valid` in `meta/games.csv`); series `2885343` (LCS Split 1 2026) has 2 feed sessions (session 1 holds the real result).
- **JetBrains Tool Requirement:** Must use at least one JetBrains tool (IDEs, JetBrains Air, or Junie AI coding agent). Trial codes (All Products Pack + 2-month AI Ultimate) are emailed within 5 business days of registration. Committing `.idea/`, `.junie/`, or `.air/` is encouraged as evidence.
- **Bonus Prize ($1,000 — Best AI-Powered Workflow Story):** Provide a direct URL to a short case study (e.g., `AI_SHOWCASE.md` in repo, blog/LinkedIn post) or short video showing how JetBrains IDEs / Junie / Air accelerated the build.

## 4. Judging Criteria
- **Stage 1 (Pass/Fail):** Theme fit + reasonable application of JetBrains tools.
- **Stage 2 (5 equally weighted criteria; tie-breaker in order 1→5):**
  1. **Technological Implementation** (skillful JetBrains tool usage + genuine working non-trivial app)
  2. **Design** (complete, coherent product experience, not just a POC)
  3. **Potential Impact** (credible real-world utility for Cloud9 LoL coaches/analysts)
  4. **Quality of the Idea** (creativity, novelty, differentiation)
  5. **Presentation** (clear <3 min public YouTube demo + compelling pitch)

## 5. Deliverables Checklist
- [x] Registered on Devpost (`gonzagalante`) — Checkpoint 1 (Confirmed 2026-12-22)
- [ ] GRID data access & JetBrains tool setup verified
- [x] Approved architecture & product concept in `IDEAS.md` — Checkpoint 2 (Propuesta 1: FEARLESS WAR ROOM, 2026-12-22)
- [x] Working live web demo deployed + tested — https://datbugg.github.io/fearless-war-room-c9/
- [x] Public GitHub repository with open-source license — https://github.com/DatBugg/fearless-war-room-c9 (MIT, 6/6 Vitest, zero raw GRID files)
- [x] JetBrains IDE / Air / Junie real session & screenshots added to `AI_SHOWCASE.md` (JetBrains Air + Junie cloud task launched 2026-12-23, `docs/jetbrains-air-junie.png`)
- [ ] Demo video (< 3 minutes, YouTube public/unlisted) via `/navigate-demo` + `/video-promotional`
- [ ] Devpost writeup covering methodology + JetBrains/AI workflow story
- [ ] Final Submit approved by user — Checkpoint 3
