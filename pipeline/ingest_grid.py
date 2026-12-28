#!/usr/bin/env python3
"""FEARLESS WAR ROOM — GRID LoL Telemetry Ingestion Pipeline.

Reads the official Sky's The Limit 2026 GRID starter dataset from STL_DATA_DIR
(default: ../stl-hackathon-2026-grid-starter) and computes compact, strictly
aggregated team/player/champion analytics for the Fearless War Room web app.

Data License Compliance:
- Never copies raw .zst, .jsonl, or meta/ files into the project repo.
- Outputs only high-level aggregated statistics (team tendencies, player pool
  summaries, normalized 12x12 spatial heatmaps, and meta presence rates).
"""

from __future__ import annotations

import collections
import concurrent.futures
import csv
import datetime as dt
import json
import os
import pathlib
import sys
import time
from typing import Any

import zstandard

# Known GRID caveats from official README.md
MULTI_SESSION_SERIES_PREFERRED = {"2885343": 1}

# Curated pro-meta champion archetype metadata (damage, primary roles, comp tags)
# Fallback defaults apply cleanly to any unlisted champion.
CHAMPION_META: dict[str, dict[str, Any]] = {
    # Top / Bruisers / Tanks
    "K'Sante": {"dmg": "AD", "roles": ["Top"], "tags": ["Frontline", "Engage", "Scaling"]},
    "Rumble": {"dmg": "AP", "roles": ["Top", "Mid"], "tags": ["Waveclear", "Teamfight", "Engage"]},
    "Gnar": {"dmg": "AD", "roles": ["Top"], "tags": ["Engage", "Frontline", "Split"]},
    "Renekton": {"dmg": "AD", "roles": ["Top"], "tags": ["Frontline", "Early", "Dive"]},
    "Jax": {"dmg": "Hybrid", "roles": ["Top"], "tags": ["Split", "Scaling", "Dive"]},
    "Ambessa": {"dmg": "AD", "roles": ["Top", "Mid"], "tags": ["Dive", "Engage", "Scaling"]},
    "Jayce": {"dmg": "AD", "roles": ["Top", "Mid"], "tags": ["Poke", "Early", "Split"]},
    "Ornn": {"dmg": "Hybrid", "roles": ["Top"], "tags": ["Frontline", "Engage", "Scaling"]},
    "Sion": {"dmg": "AD", "roles": ["Top"], "tags": ["Frontline", "Engage", "Waveclear"]},
    "Aatrox": {"dmg": "AD", "roles": ["Top"], "tags": ["Frontline", "Teamfight"]},
    "Gwen": {"dmg": "AP", "roles": ["Top"], "tags": ["Scaling", "Split"]},
    "Camille": {"dmg": "AD", "roles": ["Top"], "tags": ["Pick", "Dive", "Split"]},
    "Aurora": {"dmg": "AP", "roles": ["Top", "Mid"], "tags": ["Teamfight", "Burst"]},
    "Gragas": {"dmg": "AP", "roles": ["Top", "Jgl"], "tags": ["Disengage", "Frontline", "Engage"]},
    "Poppy": {"dmg": "AD", "roles": ["Top", "Jgl", "Sup"], "tags": ["Disengage", "Frontline", "Pick"]},
    "Yorick": {"dmg": "AD", "roles": ["Top"], "tags": ["Split"]},
    "Mordekaiser": {"dmg": "AP", "roles": ["Top"], "tags": ["Frontline", "Teamfight"]},
    "Olaf": {"dmg": "AD", "roles": ["Top"], "tags": ["Early", "Dive"]},
    "Urgot": {"dmg": "AD", "roles": ["Top"], "tags": ["Frontline", "Teamfight"]},
    "Fiora": {"dmg": "AD", "roles": ["Top"], "tags": ["Split", "Scaling"]},
    "Kennen": {"dmg": "AP", "roles": ["Top"], "tags": ["Engage", "Teamfight"]},
    "Gangplank": {"dmg": "AD", "roles": ["Top"], "tags": ["Scaling", "Waveclear", "Poke"]},
    "Shen": {"dmg": "Hybrid", "roles": ["Top", "Sup"], "tags": ["Frontline", "Pick", "Global"]},
    "Malphite": {"dmg": "AP", "roles": ["Top"], "tags": ["Frontline", "Engage"]},
    "Cho'Gath": {"dmg": "AP", "roles": ["Top"], "tags": ["Frontline", "Scaling"]},
    "Galio": {"dmg": "AP", "roles": ["Mid", "Top", "Sup"], "tags": ["Frontline", "Engage", "Global"]},
    "Swain": {"dmg": "AP", "roles": ["Mid", "Top", "Sup"], "tags": ["Frontline", "Teamfight"]},
    "Vladimir": {"dmg": "AP", "roles": ["Top", "Mid"], "tags": ["Scaling", "Teamfight"]},
    "Udyr": {"dmg": "AP", "roles": ["Top", "Jgl"], "tags": ["Frontline", "Waveclear"]},
    "Zac": {"dmg": "AP", "roles": ["Top", "Jgl"], "tags": ["Frontline", "Engage"]},
    # Jungle
    "Vi": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Engage", "Pick", "Dive"]},
    "Sejuani": {"dmg": "AP", "roles": ["Jgl"], "tags": ["Frontline", "Engage"]},
    "Maokai": {"dmg": "AP", "roles": ["Jgl", "Sup"], "tags": ["Frontline", "Engage", "Vision"]},
    "Xin Zhao": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Early", "Engage", "Frontline"]},
    "Skarner": {"dmg": "AD", "roles": ["Jgl", "Top"], "tags": ["Frontline", "Engage", "Pick"]},
    "Wukong": {"dmg": "AD", "roles": ["Jgl", "Top"], "tags": ["Engage", "Dive", "Teamfight"]},
    "Viego": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Teamfight", "Scaling"]},
    "Nocturne": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Pick", "Dive", "Global"]},
    "Zyra": {"dmg": "AP", "roles": ["Jgl", "Sup"], "tags": ["Poke", "Waveclear", "Disengage"]},
    "Nidalee": {"dmg": "AP", "roles": ["Jgl"], "tags": ["Early", "Poke"]},
    "Lee Sin": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Early", "Pick", "Dive"]},
    "Jarvan IV": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Engage", "Early", "Frontline"]},
    "Pantheon": {"dmg": "AD", "roles": ["Jgl", "Top", "Sup"], "tags": ["Early", "Pick", "Global"]},
    "Naafiri": {"dmg": "AD", "roles": ["Jgl", "Mid"], "tags": ["Dive", "Pick"]},
    "Lillia": {"dmg": "AP", "roles": ["Jgl"], "tags": ["Scaling", "Teamfight"]},
    "Brand": {"dmg": "AP", "roles": ["Jgl", "Sup"], "tags": ["Teamfight", "Waveclear"]},
    "Ivern": {"dmg": "Utility", "roles": ["Jgl"], "tags": ["Disengage", "Scaling"]},
    "Kindred": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Scaling", "Disengage"]},
    "Trundle": {"dmg": "AD", "roles": ["Jgl", "Top"], "tags": ["Frontline", "Split"]},
    "Volibear": {"dmg": "Hybrid", "roles": ["Jgl", "Top"], "tags": ["Frontline", "Early", "Dive"]},
    "Kha'Zix": {"dmg": "AD", "roles": ["Jgl"], "tags": ["Pick", "Dive"]},
    "Dr. Mundo": {"dmg": "AD", "roles": ["Jgl", "Top"], "tags": ["Frontline", "Scaling"]},
    "Zed": {"dmg": "AD", "roles": ["Jgl", "Mid"], "tags": ["Pick", "Dive"]},
    "Qiyana": {"dmg": "AD", "roles": ["Jgl", "Mid"], "tags": ["Engage", "Pick"]},
    "Diana": {"dmg": "AP", "roles": ["Jgl", "Mid"], "tags": ["Engage", "Dive"]},
    "Amumu": {"dmg": "AP", "roles": ["Jgl", "Sup"], "tags": ["Frontline", "Engage"]},
    "Elise": {"dmg": "AP", "roles": ["Jgl", "Sup"], "tags": ["Early", "Pick"]},
    "Nunu & Willump": {"dmg": "AP", "roles": ["Jgl"], "tags": ["Frontline", "Early"]},
    # Mid
    "Azir": {"dmg": "AP", "roles": ["Mid"], "tags": ["Scaling", "Waveclear", "Engage"]},
    "Orianna": {"dmg": "AP", "roles": ["Mid"], "tags": ["Waveclear", "Teamfight", "Scaling"]},
    "Taliyah": {"dmg": "AP", "roles": ["Mid", "Jgl"], "tags": ["Waveclear", "Pick", "Global"]},
    "Ahri": {"dmg": "AP", "roles": ["Mid"], "tags": ["Pick", "Waveclear"]},
    "Yone": {"dmg": "AD", "roles": ["Mid", "Top"], "tags": ["Engage", "Scaling", "Split"]},
    "Sylas": {"dmg": "AP", "roles": ["Mid", "Top"], "tags": ["Dive", "Teamfight"]},
    "Viktor": {"dmg": "AP", "roles": ["Mid"], "tags": ["Scaling", "Waveclear", "Poke"]},
    "Hwei": {"dmg": "AP", "roles": ["Mid", "Bot"], "tags": ["Waveclear", "Poke", "Teamfight"]},
    "Corki": {"dmg": "AD", "roles": ["Mid", "Bot"], "tags": ["Poke", "Waveclear", "Scaling"]},
    "Syndra": {"dmg": "AP", "roles": ["Mid"], "tags": ["Pick", "Waveclear"]},
    "LeBlanc": {"dmg": "AP", "roles": ["Mid"], "tags": ["Pick", "Early"]},
    "Akali": {"dmg": "AP", "roles": ["Mid", "Top"], "tags": ["Dive", "Pick"]},
    "Tristana": {"dmg": "AD", "roles": ["Mid", "Bot"], "tags": ["Early", "Split", "Scaling"]},
    "Smolder": {"dmg": "AD", "roles": ["Mid", "Bot", "Top"], "tags": ["Scaling", "Waveclear"]},
    "Ryze": {"dmg": "AP", "roles": ["Mid"], "tags": ["Scaling", "Waveclear", "Global"]},
    "Cassiopeia": {"dmg": "AP", "roles": ["Mid", "Top"], "tags": ["Scaling", "Disengage"]},
    "Aurelion Sol": {"dmg": "AP", "roles": ["Mid"], "tags": ["Scaling", "Waveclear", "Teamfight"]},
    "Mel": {"dmg": "AP", "roles": ["Mid", "Sup"], "tags": ["Poke", "Waveclear"]},
    "Zoe": {"dmg": "AP", "roles": ["Mid"], "tags": ["Poke", "Pick"]},
    "Lissandra": {"dmg": "AP", "roles": ["Mid"], "tags": ["Engage", "Pick", "Waveclear"]},
    "Twisted Fate": {"dmg": "AP", "roles": ["Mid"], "tags": ["Pick", "Global"]},
    "Annie": {"dmg": "AP", "roles": ["Mid"], "tags": ["Engage", "Pick"]},
    "Neeko": {"dmg": "AP", "roles": ["Mid", "Sup"], "tags": ["Engage", "Teamfight"]},
    "Karma": {"dmg": "AP", "roles": ["Sup", "Mid"], "tags": ["Poke", "Early", "Disengage"]},
    "Anivia": {"dmg": "AP", "roles": ["Mid"], "tags": ["Waveclear", "Disengage", "Scaling"]},
    "Vex": {"dmg": "AP", "roles": ["Mid"], "tags": ["Engage", "Disengage"]},
    # Bot / ADC
    "Varus": {"dmg": "AD", "roles": ["Bot"], "tags": ["Poke", "Early", "Engage"]},
    "Kalista": {"dmg": "AD", "roles": ["Bot"], "tags": ["Early", "Engage"]},
    "Kai'Sa": {"dmg": "Hybrid", "roles": ["Bot"], "tags": ["Dive", "Scaling"]},
    "Ezreal": {"dmg": "AD", "roles": ["Bot"], "tags": ["Poke", "Scaling"]},
    "Jhin": {"dmg": "AD", "roles": ["Bot"], "tags": ["Pick", "Poke"]},
    "Xayah": {"dmg": "AD", "roles": ["Bot"], "tags": ["Disengage", "Scaling"]},
    "Jinx": {"dmg": "AD", "roles": ["Bot"], "tags": ["Scaling", "Teamfight", "Waveclear"]},
    "Zeri": {"dmg": "AD", "roles": ["Bot"], "tags": ["Scaling", "Teamfight"]},
    "Lucian": {"dmg": "AD", "roles": ["Bot", "Mid"], "tags": ["Early", "Burst"]},
    "Ashe": {"dmg": "AD", "roles": ["Bot", "Sup"], "tags": ["Engage", "Pick", "Early"]},
    "Miss Fortune": {"dmg": "AD", "roles": ["Bot"], "tags": ["Teamfight", "Early"]},
    "Caitlyn": {"dmg": "AD", "roles": ["Bot"], "tags": ["Early", "Poke", "Waveclear"]},
    "Sivir": {"dmg": "AD", "roles": ["Bot"], "tags": ["Waveclear", "Scaling", "Teamfight"]},
    "Aphelios": {"dmg": "AD", "roles": ["Bot"], "tags": ["Scaling", "Teamfight"]},
    "Senna": {"dmg": "AD", "roles": ["Bot", "Sup"], "tags": ["Scaling", "Poke"]},
    "Draven": {"dmg": "AD", "roles": ["Bot"], "tags": ["Early"]},
    "Kog'Maw": {"dmg": "Hybrid", "roles": ["Bot"], "tags": ["Scaling", "Poke"]},
    "Yunara": {"dmg": "AD", "roles": ["Bot"], "tags": ["Scaling", "Teamfight"]},
    "Ziggs": {"dmg": "AP", "roles": ["Bot", "Mid"], "tags": ["Poke", "Waveclear"]},
    "Seraphine": {"dmg": "AP", "roles": ["Sup", "Bot"], "tags": ["Teamfight", "Waveclear", "Disengage"]},
    # Support
    "Rell": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Frontline", "Engage"]},
    "Nautilus": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Frontline", "Engage", "Pick"]},
    "Rakan": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Engage", "Teamfight"]},
    "Alistar": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Frontline", "Engage", "Disengage"]},
    "Leona": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Frontline", "Engage"]},
    "Braum": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Frontline", "Disengage"]},
    "Renata Glasc": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage", "Teamfight"]},
    "Nami": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Early", "Disengage"]},
    "Lulu": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage", "Scaling"]},
    "Bard": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Pick", "Engage"]},
    "Thresh": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Pick", "Disengage"]},
    "Tahm Kench": {"dmg": "Utility", "roles": ["Sup", "Top"], "tags": ["Frontline", "Disengage"]},
    "Blitzcrank": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Pick", "Early"]},
    "Pyke": {"dmg": "AD", "roles": ["Sup"], "tags": ["Pick", "Early"]},
    "Milio": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage", "Scaling"]},
    "Janna": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage"]},
    "Soraka": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage", "Scaling"]},
    "Yuumi": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Scaling"]},
    "Taric": {"dmg": "Utility", "roles": ["Sup"], "tags": ["Disengage", "Teamfight"]},
}

ROLE_ORDER = ["Top", "Jgl", "Mid", "Bot", "Sup"]
MAP_MAX_COORD = 15000.0
HEATMAP_GRID = 12


def infer_region(events_str: str) -> str:
    s = events_str.upper()
    if "LCS" in s:
        return "LCS"
    if "LCK" in s:
        return "LCK"
    if "LEC" in s:
        return "LEC"
    if "LTA NORTH" in s:
        return "LTA North"
    if "LTA SOUTH" in s:
        return "LTA South"
    if "LTA" in s:
        return "LTA"
    return "Other"


def parse_iso(ts: str | None) -> float | None:
    if not ts:
        return None
    try:
        return dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def parse_series_file(args: tuple[str, str, int]) -> dict[str, Any] | None:
    """Stream one GRID .jsonl.zst series file and extract compact per-game telemetry."""
    series_id, filepath, preferred_session = args
    games: list[dict[str, Any]] = []
    cur_session = 0
    cur_game: dict[str, Any] | None = None
    draft_bans: list[dict[str, Any]] = []
    draft_picks: list[dict[str, Any]] = []
    game_start_ts: float | None = None
    team_names: dict[str, str] = {}

    def finalize_game(g: dict[str, Any]) -> None:
        if g.get("picks") or g.get("winner_team_id"):
            games.append(g)

    try:
        with zstandard.open(filepath, "rt", encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                env = json.loads(line)
                occ = env.get("occurredAt")
                for ev in env.get("events", []):
                    etype = ev.get("type")
                    if etype == "grid-started-feed":
                        cur_session += 1
                        continue
                    if preferred_session and cur_session != preferred_session:
                        continue

                    if etype == "team-banned-character":
                        actor = (ev.get("actor") or {}).get("state") or {}
                        target = (ev.get("target") or {}).get("state") or {}
                        tid = str(actor.get("id") or "")
                        tname = actor.get("name") or ""
                        if tid and tname:
                            team_names[tid] = tname
                        draft_bans.append({
                            "team_id": tid,
                            "side": actor.get("side") or "",
                            "champ": target.get("name") or "",
                            "order": len(draft_bans) + 1,
                        })

                    elif etype == "team-picked-character":
                        actor = (ev.get("actor") or {}).get("state") or {}
                        target = (ev.get("target") or {}).get("state") or {}
                        tid = str(actor.get("id") or "")
                        tname = actor.get("name") or ""
                        if tid and tname:
                            team_names[tid] = tname
                        draft_picks.append({
                            "team_id": tid,
                            "side": actor.get("side") or "",
                            "champ": target.get("name") or "",
                            "order": len(draft_picks) + 1,
                        })

                    elif etype == "series-started-game":
                        if cur_game is not None:
                            finalize_game(cur_game)
                        target = (ev.get("target") or {}).get("state") or {}
                        game_start_ts = parse_iso(occ)
                        cur_game = {
                            "game_id": str(target.get("id") or ""),
                            "game_number": int(target.get("sequenceNumber") or (len(games) + 1)),
                            "bans": draft_bans,
                            "picks": draft_picks,
                            "winner_team_id": None,
                            "duration_sec": None,
                            "first_blood_team": None,
                            "first_dragon_team": None,
                            "first_voidgrub_team": None,
                            "first_tower_team": None,
                            "dragons": collections.Counter(),
                            "voidgrubs": collections.Counter(),
                            "towers": collections.Counter(),
                            "plates": collections.defaultdict(lambda: [0, 0, 0]),  # [top, mid, bot]
                            "scuttles": collections.defaultdict(lambda: [0, 0]),  # [top, bot]
                            "early_kills": [],  # (team_id, side, x, y)
                        }
                        draft_bans = []
                        draft_picks = []

                    elif cur_game is not None:
                        if etype == "player-killed-player":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            gstate = actor.get("game") or {}
                            if cur_game["first_blood_team"] is None and tid:
                                cur_game["first_blood_team"] = tid
                            pos = gstate.get("position") or actor.get("position")
                            ev_ts = parse_iso(occ)
                            if (
                                pos
                                and tid
                                and game_start_ts is not None
                                and ev_ts is not None
                                and (ev_ts - game_start_ts) <= 960.0  # first ~16 min real time
                            ):
                                x, y = pos.get("x"), pos.get("y")
                                if isinstance(x, (int, float)) and isinstance(y, (int, float)):
                                    cur_game["early_kills"].append((tid, actor.get("side") or "", float(x), float(y)))

                        elif etype == "player-completed-slayDragon":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                cur_game["dragons"][tid] += 1
                                if cur_game["first_dragon_team"] is None:
                                    cur_game["first_dragon_team"] = tid

                        elif etype == "player-completed-slayVoidGrub":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                cur_game["voidgrubs"][tid] += 1
                                if cur_game["first_voidgrub_team"] is None:
                                    cur_game["first_voidgrub_team"] = tid

                        elif etype == "player-destroyed-tower":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                cur_game["towers"][tid] += 1
                                if cur_game["first_tower_team"] is None:
                                    cur_game["first_tower_team"] = tid

                        elif etype and etype.startswith("player-completed-destroyTurretPlate"):
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                if "Top" in etype:
                                    cur_game["plates"][tid][0] += 1
                                elif "Mid" in etype:
                                    cur_game["plates"][tid][1] += 1
                                elif "Bot" in etype:
                                    cur_game["plates"][tid][2] += 1

                        elif etype == "player-completed-slayRiftScuttlerTop":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                cur_game["scuttles"][tid][0] += 1

                        elif etype == "player-completed-slayRiftScuttlerBot":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            tid = str(actor.get("teamId") or "")
                            if tid:
                                cur_game["scuttles"][tid][1] += 1

                        elif etype == "team-won-game":
                            actor = (ev.get("actor") or {}).get("state") or {}
                            target = (ev.get("target") or {}).get("state") or {}
                            tid = str(actor.get("id") or "")
                            cur_game["winner_team_id"] = tid
                            clock = target.get("clock") or {}
                            if isinstance(clock, dict) and isinstance(clock.get("currentSeconds"), (int, float)):
                                cur_game["duration_sec"] = float(clock["currentSeconds"])
                            elif game_start_ts is not None:
                                ev_ts = parse_iso(occ)
                                if ev_ts is not None and ev_ts > game_start_ts:
                                    cur_game["duration_sec"] = ev_ts - game_start_ts

                        # Capture rich player/team box-score from final full-state snapshots
                        if ev.get("includesFullState"):
                            st_games = (ev.get("seriesState") or {}).get("games") or []
                            for sg in st_games:
                                if str(sg.get("id") or "") == cur_game["game_id"] or int(sg.get("sequenceNumber") or 0) == cur_game["game_number"]:
                                    box = {}
                                    for st_team in sg.get("teams") or []:
                                        stid = str(st_team.get("id") or "")
                                        if not stid:
                                            continue
                                        p_list = []
                                        for sp in st_team.get("players") or []:
                                            uk = sp.get("unitKills") or []
                                            cs = sum(int(u.get("count") or 0) for u in uk if u.get("unitName") in ("minion", "neutralMinion"))
                                            p_list.append({
                                                "pid": str(sp.get("id") or ""),
                                                "kills": int(sp.get("kills") or 0),
                                                "deaths": int(sp.get("deaths") or 0),
                                                "assists": int(sp.get("killAssistsGiven") or 0),
                                                "kp": float(sp.get("killParticipation") or 0.0),
                                                "dpm": float(sp.get("damagePerMinute") or 0.0),
                                                "dmgPct": float(sp.get("damagePercentage") or 0.0),
                                                "gpm": float(sp.get("moneyPerMinute") or 0.0),
                                                "cs": cs,
                                                "vspm": float(sp.get("visionScorePerMinute") or 0.0),
                                                "fwd": float(sp.get("forwardPercentage") or 0.0),
                                            })
                                        box[stid] = {
                                            "kills": int(st_team.get("kills") or 0),
                                            "deaths": int(st_team.get("deaths") or 0),
                                            "gpm": float(st_team.get("moneyPerMinute") or 0.0),
                                            "dpm": float(st_team.get("damagePerMinute") or 0.0),
                                            "vspm": float(st_team.get("visionScorePerMinute") or 0.0),
                                            "players": p_list,
                                        }
                                    if box:
                                        cur_game["box"] = box
                                    break

        if cur_game is not None:
            finalize_game(cur_game)

        # Convert defaultdict/Counter to plain dicts for pickle return
        for g in games:
            g["dragons"] = dict(g["dragons"])
            g["voidgrubs"] = dict(g["voidgrubs"])
            g["towers"] = dict(g["towers"])
            g["plates"] = dict(g["plates"])
            g["scuttles"] = dict(g["scuttles"])
        return {"series_id": series_id, "games": games, "team_names": team_names}
    except Exception as exc:
        print(f"[WARN] Failed parsing series {series_id}: {exc}", file=sys.stderr)
        return None


def infer_player_role(champ_counts: dict[str, int]) -> str:
    scores = collections.Counter()
    for champ, cnt in champ_counts.items():
        roles = CHAMPION_META.get(champ, {}).get("roles", [])
        if roles:
            scores[roles[0]] += cnt * 2
            for r in roles[1:]:
                scores[r] += cnt
    if not scores:
        return "Flex"
    return scores.most_common(1)[0][0]


def main() -> None:
    t0 = time.time()
    data_dir = pathlib.Path(
        os.environ.get("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter")
    ).resolve()
    out_path = pathlib.Path(
        os.environ.get("WARROOM_OUT", "src/public/data/warroom_analytics.json")
    ).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if not (data_dir / "meta" / "games.csv").exists():
        sys.exit(f"ERROR: GRID dataset not found at {data_dir}. Set STL_DATA_DIR.")

    print(f"[1/4] Loading metadata from {data_dir} ...")
    # Valid games index from meta/games.csv
    valid_games: dict[tuple[str, int], dict[str, str]] = {}
    valid_series_ids: set[str] = set()
    with open(data_dir / "meta" / "games.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["title"] != "lol":
                continue
            if row["session_valid"].lower() != "true":
                continue
            sid = row["series_id"]
            sess = int(row["session"] or 1)
            pref = MULTI_SESSION_SERIES_PREFERRED.get(sid)
            if pref is not None and sess != pref:
                continue
            gnum = int(row["game_number"])
            valid_games[(sid, gnum)] = row
            valid_series_ids.add(sid)

    # Team metadata
    team_meta: dict[str, dict[str, Any]] = {}
    with open(data_dir / "meta" / "teams.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["title"] != "lol":
                continue
            team_meta[row["team_id"]] = {
                "id": row["team_id"],
                "name": row["name"],
                "region": infer_region(row["events"]),
                "events": row["events"],
                "last_seen": row["last_seen"],
            }

    # Rosters per valid game
    # player_pools[team_id][player_id] -> stats
    player_names: dict[str, str] = {}
    team_player_last_seen: dict[str, dict[str, str]] = collections.defaultdict(dict)
    team_player_champs: dict[str, dict[str, dict[str, list[int]]]] = collections.defaultdict(
        lambda: collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0]))
    )  # [games, wins, g3plus_games]
    team_player_games: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)

    with open(data_dir / "meta" / "rosters.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["title"] != "lol":
                continue
            sid = row["series_id"]
            gnum = int(row["game_number"])
            ginfo = valid_games.get((sid, gnum))
            if not ginfo:
                continue
            sess = int(row["session"] or 1)
            pref = MULTI_SESSION_SERIES_PREFERRED.get(sid)
            if pref is not None and sess != pref:
                continue
            tid = row["team_id"]
            pid = row["player_id"]
            pname = (row["player_name"] or "").strip()
            champ = (row["character_name"] or "").strip()
            if not (tid and pid and champ) or "test" in pname.lower():
                continue
            player_names[pid] = pname
            won = 1 if ginfo["winner_team_id"] == tid else 0
            g3p = 1 if gnum >= 3 else 0
            st = team_player_champs[tid][pid][champ]
            st[0] += 1
            st[1] += won
            st[2] += g3p
            team_player_games[tid][pid] += 1
            started = ginfo.get("started_at") or ""
            if started > team_player_last_seen[tid].get(pid, ""):
                team_player_last_seen[tid][pid] = started

    # Series file list
    jobs: list[tuple[str, str, int]] = []
    with open(data_dir / "lol" / "series.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            sid = row["series_id"]
            if sid in valid_series_ids:
                jobs.append((sid, str(data_dir / row["file"]), MULTI_SESSION_SERIES_PREFERRED.get(sid, 0)))

    print(f"[2/4] Streaming {len(jobs)} valid LoL series in parallel ...")
    results: list[dict[str, Any]] = []
    workers = min(os.cpu_count() or 4, 10)
    with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
        for res in ex.map(parse_series_file, jobs, chunksize=8):
            if res is not None:
                results.append(res)

    print(f"[3/4] Aggregating draft DNA, Fearless shifts, and macro telemetry ...")
    # Global champion stats
    champ_stats: dict[str, dict[str, Any]] = collections.defaultdict(
        lambda: {
            "picks": 0, "wins": 0, "bans": 0,
            "bluePicks": 0, "blueWins": 0, "redPicks": 0, "redWins": 0,
            "g12Picks": 0, "g35Picks": 0, "b1Picks": 0, "r5Picks": 0,
        }
    )

    # Team accumulators
    teams_acc: dict[str, dict[str, Any]] = collections.defaultdict(
        lambda: {
            "games": 0, "wins": 0,
            "blueGames": 0, "blueWins": 0,
            "redGames": 0, "redWins": 0,
            "g12Games": 0, "g12Wins": 0,
            "g35Games": 0, "g35Wins": 0,
            "durSum": 0.0, "durCnt": 0,
            "fb": 0, "fDrag": 0, "fGrub": 0, "fTower": 0,
            "dragSum": 0, "grubSum": 0, "towerSum": 0,
            "killsSum": 0, "deathsSum": 0, "gpmSum": 0.0, "dpmSum": 0.0, "vspmSum": 0.0, "boxCnt": 0,
            "h2hC9": [],
            "pStats": collections.defaultdict(lambda: {"n": 0, "k": 0, "d": 0, "a": 0, "kp": 0.0, "dpm": 0.0, "dmgPct": 0.0, "gpm": 0.0, "csMin": 0.0, "vspm": 0.0, "fwd": 0.0}),
            "plates": [0, 0, 0],  # top, mid, bot
            "scuttles": [0, 0],   # top, bot
            "b1": collections.defaultdict(lambda: [0, 0]),
            "r12": collections.defaultdict(lambda: [0, 0]),
            "r5": collections.defaultdict(lambda: [0, 0]),
            "bansBy": collections.Counter(),
            "bansAgainst": collections.Counter(),
            "synergies": collections.defaultdict(lambda: [0, 0]),
            "heatmap": [[0] * HEATMAP_GRID for _ in range(HEATMAP_GRID)],
        }
    )

    total_games_processed = 0
    for series in results:
        sid = series["series_id"]
        for g in series["games"]:
            gnum = g["game_number"]
            gmeta = valid_games.get((sid, gnum))
            if not gmeta:
                continue
            total_games_processed += 1
            t1, t2 = gmeta["team1_id"], gmeta["team2_id"]
            winner = gmeta["winner_team_id"] or g["winner_team_id"]
            sides = {t1: gmeta["team1_side"], t2: gmeta["team2_side"]}

            # Team baseline & macro
            for tid in (t1, t2):
                acc = teams_acc[tid]
                won = 1 if winner == tid else 0
                side = sides.get(tid, "")
                acc["games"] += 1
                acc["wins"] += won
                if side == "blue":
                    acc["blueGames"] += 1
                    acc["blueWins"] += won
                elif side == "red":
                    acc["redGames"] += 1
                    acc["redWins"] += won
                if gnum <= 2:
                    acc["g12Games"] += 1
                    acc["g12Wins"] += won
                else:
                    acc["g35Games"] += 1
                    acc["g35Wins"] += won
                if g["duration_sec"] and 600 <= g["duration_sec"] <= 5400:
                    acc["durSum"] += g["duration_sec"]
                    acc["durCnt"] += 1
                if g["first_blood_team"] == tid:
                    acc["fb"] += 1
                if g["first_dragon_team"] == tid:
                    acc["fDrag"] += 1
                if g["first_voidgrub_team"] == tid:
                    acc["fGrub"] += 1
                if g["first_tower_team"] == tid:
                    acc["fTower"] += 1
                acc["dragSum"] += g["dragons"].get(tid, 0)
                acc["grubSum"] += g["voidgrubs"].get(tid, 0)
                acc["towerSum"] += g["towers"].get(tid, 0)
                pl = g["plates"].get(tid, [0, 0, 0])
                for i in range(3):
                    acc["plates"][i] += pl[i]
                sc = g["scuttles"].get(tid, [0, 0])
                acc["scuttles"][0] += sc[0]
                acc["scuttles"][1] += sc[1]

                # Deep box-score aggregation (KDA, DPM, GPM, CS/m, KP%, Vision, Forward%)
                box = (g.get("box") or {}).get(tid)
                if box:
                    acc["boxCnt"] += 1
                    acc["killsSum"] += box["kills"]
                    acc["deathsSum"] += box["deaths"]
                    acc["gpmSum"] += box["gpm"]
                    acc["dpmSum"] += box["dpm"]
                    acc["vspmSum"] += box["vspm"]
                    dur_min = max(10.0, (g.get("duration_sec") or 1800.0) / 60.0)
                    for sp in box.get("players") or []:
                        ps = acc["pStats"][sp["pid"]]
                        ps["n"] += 1
                        ps["k"] += sp["kills"]
                        ps["d"] += sp["deaths"]
                        ps["a"] += sp["assists"]
                        ps["kp"] += sp["kp"]
                        ps["dpm"] += sp["dpm"]
                        ps["dmgPct"] += sp["dmgPct"]
                        ps["gpm"] += sp["gpm"]
                        ps["csMin"] += sp["cs"] / dur_min
                        ps["vspm"] += sp["vspm"]
                        ps["fwd"] += sp["fwd"]

            # Record Head-to-Head vs Cloud9 Kia ("47351")
            if "47351" in (t1, t2):
                other_id = t2 if t1 == "47351" else t1
                teams_acc[other_id]["h2hC9"].append({
                    "date": (gmeta.get("started_at") or "")[:10],
                    "patch": gmeta.get("patch") or "",
                    "gameNum": gnum,
                    "c9Side": sides.get("47351", "blue"),
                    "c9Won": winner == "47351",
                })

            # Early kills spatial grid
            for k_tid, _k_side, x, y in g["early_kills"]:
                if k_tid in teams_acc:
                    gx = min(HEATMAP_GRID - 1, max(0, int((x / MAP_MAX_COORD) * HEATMAP_GRID)))
                    gy = min(HEATMAP_GRID - 1, max(0, int((y / MAP_MAX_COORD) * HEATMAP_GRID)))
                    teams_acc[k_tid]["heatmap"][gy][gx] += 1

            # Bans
            for b in g["bans"]:
                champ = b["champ"]
                btid = b["team_id"]
                if not champ:
                    continue
                champ_stats[champ]["bans"] += 1
                if btid in (t1, t2):
                    other = t2 if btid == t1 else t1
                    teams_acc[btid]["bansBy"][champ] += 1
                    teams_acc[other]["bansAgainst"][champ] += 1

            # Picks (exact tournament order: 1=B1, 2=R1, 3=R2, ..., 10=R5)
            picks_by_team: dict[str, list[str]] = collections.defaultdict(list)
            for p in g["picks"]:
                champ = p["champ"]
                ptid = p["team_id"]
                side = p["side"] or sides.get(ptid, "")
                order = p["order"]
                if not champ:
                    continue
                won = 1 if winner == ptid else 0
                cs = champ_stats[champ]
                cs["picks"] += 1
                cs["wins"] += won
                if side == "blue":
                    cs["bluePicks"] += 1
                    cs["blueWins"] += won
                elif side == "red":
                    cs["redPicks"] += 1
                    cs["redWins"] += won
                if gnum <= 2:
                    cs["g12Picks"] += 1
                else:
                    cs["g35Picks"] += 1
                if order == 1 and side == "blue":
                    cs["b1Picks"] += 1
                    if ptid in teams_acc:
                        teams_acc[ptid]["b1"][champ][0] += 1
                        teams_acc[ptid]["b1"][champ][1] += won
                if order in (2, 3) and side == "red":
                    if ptid in teams_acc:
                        teams_acc[ptid]["r12"][champ][0] += 1
                        teams_acc[ptid]["r12"][champ][1] += won
                if order == 10 and side == "red":
                    cs["r5Picks"] += 1
                    if ptid in teams_acc:
                        teams_acc[ptid]["r5"][champ][0] += 1
                        teams_acc[ptid]["r5"][champ][1] += won
                if ptid in (t1, t2):
                    picks_by_team[ptid].append(champ)

            # Synergy pairs per team
            for ptid, plist in picks_by_team.items():
                won = 1 if winner == ptid else 0
                uniq = sorted(set(plist))
                for i in range(len(uniq)):
                    for j in range(i + 1, len(uniq)):
                        key = f"{uniq[i]} + {uniq[j]}"
                        teams_acc[ptid]["synergies"][key][0] += 1
                        teams_acc[ptid]["synergies"][key][1] += won

    # Serialize clean team objects
    def top_pick_list(d: dict[str, list[int]], limit: int = 8) -> list[dict[str, Any]]:
        items = sorted(d.items(), key=lambda kv: (-kv[1][0], -kv[1][1]))[:limit]
        return [
            {"champ": k, "games": v[0], "wins": v[1], "wr": round(v[1] / v[0], 3)}
            for k, v in items
        ]

    teams_out: list[dict[str, Any]] = []
    for tid, acc in teams_acc.items():
        if acc["games"] < 3:
            continue
        meta = team_meta.get(tid, {"id": tid, "name": f"Team {tid}", "region": "Other", "last_seen": ""})
        gcnt = acc["games"]

        # Select primary 5-player roster (most recent active players with >= 3 games)
        pid_scores = []
        for pid, pgames in team_player_games[tid].items():
            if pgames < 2:
                continue
            last_dt = team_player_last_seen[tid].get(pid, "")
            pid_scores.append((last_dt[:7], pgames, pid))
        pid_scores.sort(reverse=True)
        selected_pids = [pid for _, _, pid in pid_scores[:6]]

        roster = []
        used_roles: set[str] = set()
        for pid in selected_pids:
            champ_map = team_player_champs[tid][pid]
            role = infer_player_role({c: v[0] for c, v in champ_map.items()})
            if role in used_roles and len(roster) >= 5:
                continue
            used_roles.add(role)
            pool = sorted(champ_map.items(), key=lambda kv: (-kv[1][0], -kv[1][1]))[:14]
            ps = acc["pStats"].get(pid)
            pn = ps["n"] if ps and ps["n"] > 0 else 0
            kda_val = round((ps["k"] + ps["a"]) / max(1, ps["d"]), 2) if pn else 0.0
            roster.append({
                "playerId": pid,
                "name": player_names.get(pid, pid),
                "role": role,
                "games": team_player_games[tid][pid],
                "uniqueChamps": len(champ_map),
                "stats": {
                    "kda": kda_val,
                    "avgKills": round(ps["k"] / pn, 1) if pn else 0.0,
                    "avgDeaths": round(ps["d"] / pn, 1) if pn else 0.0,
                    "avgAssists": round(ps["a"] / pn, 1) if pn else 0.0,
                    "kp": round(ps["kp"] / pn, 1) if pn else 0.0,
                    "dpm": round(ps["dpm"] / pn) if pn else 0,
                    "dmgPct": round(ps["dmgPct"] / pn, 1) if pn else 0.0,
                    "gpm": round(ps["gpm"] / pn) if pn else 0,
                    "csMin": round(ps["csMin"] / pn, 1) if pn else 0.0,
                    "vspm": round(ps["vspm"] / pn, 2) if pn else 0.0,
                    "fwdPct": round(ps["fwd"] / pn, 1) if pn else 0.0,
                },
                "pool": [
                    {
                        "champ": c,
                        "games": v[0],
                        "wins": v[1],
                        "wr": round(v[1] / v[0], 3),
                        "g35Games": v[2],
                    }
                    for c, v in pool
                ],
            })
        roster.sort(key=lambda r: ROLE_ORDER.index(r["role"]) if r["role"] in ROLE_ORDER else 99)
        roster = roster[:5]

        # Normalize heatmap 0..1
        max_hm = max((max(row) for row in acc["heatmap"]), default=1) or 1
        norm_hm = [[round(val / max_hm, 3) for val in row] for row in acc["heatmap"]]

        total_plates = sum(acc["plates"]) or 1
        total_scuttles = sum(acc["scuttles"]) or 1

        teams_out.append({
            "id": tid,
            "name": meta["name"],
            "region": meta["region"],
            "games": gcnt,
            "wins": acc["wins"],
            "wr": round(acc["wins"] / gcnt, 3),
            "blueGames": acc["blueGames"],
            "blueWr": round(acc["blueWins"] / acc["blueGames"], 3) if acc["blueGames"] else 0.0,
            "redGames": acc["redGames"],
            "redWr": round(acc["redWins"] / acc["redGames"], 3) if acc["redGames"] else 0.0,
            "g12Games": acc["g12Games"],
            "g12Wr": round(acc["g12Wins"] / acc["g12Games"], 3) if acc["g12Games"] else 0.0,
            "g35Games": acc["g35Games"],
            "g35Wr": round(acc["g35Wins"] / acc["g35Games"], 3) if acc["g35Games"] else 0.0,
            "avgDurationMin": round((acc["durSum"] / acc["durCnt"]) / 60.0, 1) if acc["durCnt"] else 31.5,
            "macro": {
                "firstBloodRate": round(acc["fb"] / gcnt, 3),
                "firstDragonRate": round(acc["fDrag"] / gcnt, 3),
                "firstVoidGrubRate": round(acc["fGrub"] / gcnt, 3),
                "firstTowerRate": round(acc["fTower"] / gcnt, 3),
                "avgDragons": round(acc["dragSum"] / gcnt, 2),
                "avgVoidGrubs": round(acc["grubSum"] / gcnt, 2),
                "avgTowers": round(acc["towerSum"] / gcnt, 2),
                "avgKills": round(acc["killsSum"] / acc["boxCnt"], 1) if acc["boxCnt"] else 0.0,
                "avgDeaths": round(acc["deathsSum"] / acc["boxCnt"], 1) if acc["boxCnt"] else 0.0,
                "avgGpm": round(acc["gpmSum"] / acc["boxCnt"]) if acc["boxCnt"] else 0,
                "avgDpm": round(acc["dpmSum"] / acc["boxCnt"]) if acc["boxCnt"] else 0,
                "avgVspm": round(acc["vspmSum"] / acc["boxCnt"], 2) if acc["boxCnt"] else 0.0,
                "plateShare": {
                    "top": round(acc["plates"][0] / total_plates, 3),
                    "mid": round(acc["plates"][1] / total_plates, 3),
                    "bot": round(acc["plates"][2] / total_plates, 3),
                },
                "scuttleSide": {
                    "top": round(acc["scuttles"][0] / total_scuttles, 3),
                    "bot": round(acc["scuttles"][1] / total_scuttles, 3),
                },
                "earlyKillHeatmap": norm_hm,
            },
            "draftDna": {
                "b1Picks": top_pick_list(acc["b1"], 8),
                "r12Picks": top_pick_list(acc["r12"], 8),
                "r5Picks": top_pick_list(acc["r5"], 6),
                "bansBy": [{"champ": c, "count": n} for c, n in acc["bansBy"].most_common(10)],
                "bansAgainst": [{"champ": c, "count": n} for c, n in acc["bansAgainst"].most_common(10)],
                "synergies": [
                    {"pair": k, "games": v[0], "wins": v[1], "wr": round(v[1] / v[0], 3)}
                    for k, v in sorted(
                        ((k, v) for k, v in acc["synergies"].items() if v[0] >= 3),
                        key=lambda kv: (-kv[1][0], -kv[1][1]),
                    )[:10]
                ],
            },
            "h2hC9": sorted(acc["h2hC9"], key=lambda x: x["date"], reverse=True)[:12],
            "roster": roster,
        })

    # Put Cloud9 Kia first, then sort by region & games
    teams_out.sort(key=lambda t: (0 if t["id"] == "47351" else 1, -t["games"], t["name"]))

    # Champions catalog
    champions_out: list[dict[str, Any]] = []
    for cname, cs in sorted(champ_stats.items(), key=lambda kv: -(kv[1]["picks"] + kv[1]["bans"])):
        meta = CHAMPION_META.get(cname, {"dmg": "AD", "roles": ["Flex"], "tags": ["Teamfight"]})
        presence = round((cs["picks"] + cs["bans"]) / max(1, total_games_processed), 3)
        champions_out.append({
            "name": cname,
            "dmg": meta["dmg"],
            "roles": meta["roles"],
            "tags": meta["tags"],
            "picks": cs["picks"],
            "bans": cs["bans"],
            "presence": presence,
            "wr": round(cs["wins"] / cs["picks"], 3) if cs["picks"] else 0.5,
            "blueWr": round(cs["blueWins"] / cs["bluePicks"], 3) if cs["bluePicks"] else 0.5,
            "redWr": round(cs["redWins"] / cs["redPicks"], 3) if cs["redPicks"] else 0.5,
            "g12Picks": cs["g12Picks"],
            "g35Picks": cs["g35Picks"],
            "b1Picks": cs["b1Picks"],
            "r5Picks": cs["r5Picks"],
        })

    payload = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "source": "GRID Official Esports Telemetry (2025-2026 LCK/LEC/LTA/LCS)",
        "summary": {
            "seriesCount": len(results),
            "gamesCount": total_games_processed,
            "teamsCount": len(teams_out),
            "championsCount": len(champions_out),
            "cloud9TeamId": "47351",
        },
        "teams": teams_out,
        "champions": champions_out,
    }

    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"[4/4] Done in {time.time() - t0:.1f}s -> {out_path} "
        f"({size_kb:.1f} KB, {len(results)} series, {total_games_processed} games, "
        f"{len(teams_out)} teams, {len(champions_out)} champions)"
    )


if __name__ == "__main__":
    main()
