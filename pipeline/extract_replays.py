#!/usr/bin/env python3
"""FEARLESS WAR ROOM — Cloud9 Kia 2D Match Replay & Pathing Extractor.

Reads curated recent Cloud9 Kia series from STL_DATA_DIR
(default: ../stl-hackathon-2026-grid-starter) and exports a compact,
playback-ready JSON (src/public/data/replays_showcase.json) with:
- 10-player interpolated position tracks (sampled every 15s + key events)
- Major timeline events (Kills, Dragons, Voidgrubs, Herald, Baron, Towers)
- Team gold difference curve (every 60s)
- Automated post-match coaching report & improvement points

Data License Compliance:
- Small curated showcase excerpt strictly for demonstrating the hackathon app to judges.
- Reproducible from any local clone of stl-hackathon-2026-grid-starter.
"""

from __future__ import annotations

import collections
import csv
import datetime as dt
import json
import os
import pathlib
import sys
from typing import Any

import zstandard

CLOUD9_ID = "47351"
SAMPLE_INTERVAL_SEC = 15
GOLD_INTERVAL_SEC = 60


def parse_iso(ts: str | None) -> float | None:
    if not ts:
        return None
    try:
        return dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def extract_game_replay(
    filepath: pathlib.Path,
    series_meta: dict[str, str],
    games_meta: dict[int, dict[str, str]],
    roster_by_game: dict[int, list[dict[str, str]]],
    max_games: int = 1,
) -> list[dict[str, Any]]:
    replays: list[dict[str, Any]] = []
    cur_game_num = 0
    in_game = False
    start_ts: float | None = None
    last_sec = 0

    # Per-game accumulators
    player_pos_raw: dict[str, list[tuple[int, int, int]]] = collections.defaultdict(list)
    player_gold_raw: dict[str, list[tuple[int, int]]] = collections.defaultdict(list)
    player_kills: collections.Counter = collections.Counter()
    player_deaths: collections.Counter = collections.Counter()
    events_list: list[dict[str, Any]] = []
    player_info: dict[str, dict[str, Any]] = {}
    team_names: dict[str, str] = {}
    team_sides: dict[str, str] = {}
    winner_id = ""

    def flush_game() -> None:
        if not in_game or cur_game_num not in games_meta:
            return
        gmeta = games_meta[cur_game_num]
        duration = max(last_sec, 900)
        t1, t2 = gmeta["team1_id"], gmeta["team2_id"]
        blue_id = t1 if gmeta["team1_side"] == "blue" else t2
        red_id = t2 if blue_id == t1 else t1
        blue_name = gmeta["team1_name"] if blue_id == t1 else gmeta["team2_name"]
        red_name = gmeta["team2_name"] if red_id == t2 else gmeta["team1_name"]
        win_id = gmeta["winner_team_id"] or winner_id

        # Populate player roster from meta/rosters.csv
        roster_rows = roster_by_game.get(cur_game_num, [])
        players_out: list[dict[str, Any]] = []
        blue_pids: set[str] = set()
        red_pids: set[str] = set()

        for r in roster_rows:
            pid = r["player_id"]
            side = r["side"]
            if side == "blue":
                blue_pids.add(pid)
            else:
                red_pids.add(pid)
            # Sample positions every SAMPLE_INTERVAL_SEC using carry-forward/linear
            raw_pts = sorted(player_pos_raw.get(pid, []), key=lambda x: x[0])
            base_x, base_y = (500, 500) if side == "blue" else (14300, 14300)
            track: list[list[int]] = []
            idx = 0
            cur_x, cur_y = base_x, base_y
            for t_sec in range(0, duration + 1, SAMPLE_INTERVAL_SEC):
                while idx < len(raw_pts) and raw_pts[idx][0] <= t_sec:
                    cur_x, cur_y = raw_pts[idx][1], raw_pts[idx][2]
                    idx += 1
                track.append([t_sec, cur_x, cur_y])

            players_out.append({
                "id": pid,
                "name": (r["player_name"] or "").strip(),
                "champ": (r["character_name"] or "").strip(),
                "side": side,
                "teamId": r["team_id"],
                "kills": player_kills[pid],
                "deaths": player_deaths[pid],
                "track": track,
            })

        # Compute Blue - Red Gold Diff curve every 60s
        gold_curve: list[dict[str, int]] = []
        last_gold: dict[str, int] = {p["id"]: 500 for p in players_out}
        gold_ptrs: dict[str, int] = {p["id"]: 0 for p in players_out}
        gold_sorted: dict[str, list[tuple[int, int]]] = {
            p["id"]: sorted(player_gold_raw.get(p["id"], []), key=lambda x: x[0])
            for p in players_out
        }
        for t_sec in range(0, duration + 1, GOLD_INTERVAL_SEC):
            for p in players_out:
                pid = p["id"]
                arr = gold_sorted[pid]
                ptr = gold_ptrs[pid]
                while ptr < len(arr) and arr[ptr][0] <= t_sec:
                    last_gold[pid] = arr[ptr][1]
                    ptr += 1
                gold_ptrs[pid] = ptr
            b_gold = sum(last_gold[pid] for pid in blue_pids)
            r_gold = sum(last_gold[pid] for pid in red_pids)
            gold_curve.append({"sec": t_sec, "blueGold": b_gold, "redGold": r_gold, "diff": b_gold - r_gold})

        # Automated post-match coaching report & improvement points
        max_swing = 0
        swing_min = 0
        for i in range(1, len(gold_curve)):
            delta = gold_curve[i]["diff"] - gold_curve[i - 1]["diff"]
            if abs(delta) > abs(max_swing):
                max_swing = delta
                swing_min = gold_curve[i]["sec"] // 60

        c9_side = "blue" if blue_id == CLOUD9_ID else "red"
        c9_won = win_id == CLOUD9_ID
        c9_kills = sum(1 for e in events_list if e["type"] == "kill" and e["side"] == c9_side)
        opp_kills = sum(1 for e in events_list if e["type"] == "kill" and e["side"] != c9_side)
        c9_drags = sum(1 for e in events_list if e["type"] == "dragon" and e["side"] == c9_side)
        c9_grubs = sum(1 for e in events_list if e["type"] == "voidgrub" and e["side"] == c9_side)
        c9_barons = sum(1 for e in events_list if e["type"] == "baron" and e["side"] == c9_side)
        early_deaths_c9 = sum(1 for e in events_list if e["type"] == "kill" and e["side"] != c9_side and e["sec"] <= 900)

        insights: list[str] = []
        improvements: list[str] = []
        insights.append(
            f"{'Victory' if c9_won else 'Defeat'} for Cloud9 Kia ({c9_side.upper()} side) in {duration // 60}m {duration % 60:02d}s · Kills {c9_kills}–{opp_kills}."
        )
        insights.append(
            f"Objective control: {c9_grubs} Voidgrubs, {c9_drags} Dragons, {c9_barons} Barons secured by Cloud9 Kia."
        )
        if swing_min > 0:
            who_swung = blue_name if max_swing > 0 else red_name
            insights.append(
                f"Biggest momentum swing at {swing_min:02d}:00 ({'+' if max_swing > 0 else ''}{max_swing}g shift toward {who_swung})."
            )

        if early_deaths_c9 >= 4:
            improvements.append(
                f"Early-game vulnerability: Cloud9 Kia conceded {early_deaths_c9} kills before 15:00 — review pre-14m jungle tracking and river vision."
            )
        else:
            improvements.append(
                f"Disciplined early laning: only {early_deaths_c9} deaths before 15:00 — maintain tempo into mid-game setups."
            )
        if c9_grubs == 0:
            improvements.append(
                "Conceded all Voidgrubs — improve Top/Mid wave priority 45s before the 6:00 spawn window."
            )
        if c9_drags <= 1 and duration >= 1500:
            improvements.append(
                "Low Dragon control — set up bot-river wards 60s before spawn or force decisive cross-map Baron trades."
            )
        if not c9_won and swing_min > 0:
            improvements.append(
                f"Review VOD around {max(0, swing_min - 1):02d}:00–{swing_min + 1:02d}:00 where the decisive gold swing occurred."
            )

        replays.append({
            "id": f"{series_meta['series_id']}_g{cur_game_num}",
            "seriesId": series_meta["series_id"],
            "gameNumber": cur_game_num,
            "event": series_meta["event"],
            "stage": series_meta["stage"],
            "date": series_meta["scheduled_start"][:10],
            "durationSec": duration,
            "blueTeam": {"id": blue_id, "name": blue_name},
            "redTeam": {"id": red_id, "name": red_name},
            "winnerSide": "blue" if win_id == blue_id else "red",
            "players": players_out,
            "events": events_list,
            "goldCurve": gold_curve,
            "report": {
                "insights": insights,
                "improvements": improvements,
            },
        })

    with zstandard.open(filepath, "rt", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            env = json.loads(line)
            occ_ts = parse_iso(env.get("occurredAt"))
            for ev in env.get("events", []):
                etype = ev.get("type", "")
                if etype == "series-started-game":
                    if in_game:
                        flush_game()
                        if len(replays) >= max_games:
                            return replays
                    target = (ev.get("target") or {}).get("state") or {}
                    cur_game_num = int(target.get("sequenceNumber") or (cur_game_num + 1))
                    in_game = True
                    start_ts = occ_ts
                    last_sec = 0
                    player_pos_raw.clear()
                    player_gold_raw.clear()
                    player_kills.clear()
                    player_deaths.clear()
                    events_list = []
                    winner_id = ""
                    continue

                if not in_game or start_ts is None or occ_ts is None:
                    continue

                sec = max(0, int(occ_ts - start_ts))
                if sec > last_sec:
                    last_sec = sec

                actor = (ev.get("actor") or {}).get("state") or {}
                if isinstance(actor, dict):
                    g = actor.get("game")
                    pid = str(actor.get("id") or "")
                    side = actor.get("side") or ""
                    if pid and isinstance(g, dict):
                        pos = g.get("position")
                        if isinstance(pos, dict) and isinstance(pos.get("x"), (int, float)):
                            player_pos_raw[pid].append((sec, int(pos["x"]), int(pos["y"])))
                        nw = g.get("totalMoneyEarned") or g.get("netWorth")
                        if isinstance(nw, (int, float)) and nw > 0:
                            player_gold_raw[pid].append((sec, int(nw)))

                # Major timeline events
                if etype == "player-killed-player":
                    target = (ev.get("target") or {}).get("state") or {}
                    killer_id = str(actor.get("id") or "")
                    victim_id = str(target.get("id") or "")
                    killer_name = (actor.get("name") or "").strip()
                    victim_name = (target.get("name") or "").strip()
                    side = actor.get("side") or ""
                    pos = ((actor.get("game") or {}).get("position")) or {}
                    if killer_id:
                        player_kills[killer_id] += 1
                    if victim_id:
                        player_deaths[victim_id] += 1
                    events_list.append({
                        "sec": sec,
                        "type": "kill",
                        "side": side,
                        "actor": killer_name,
                        "target": victim_name,
                        "label": f"{killer_name} eliminated {victim_name}",
                        "x": int(pos.get("x", 7500)),
                        "y": int(pos.get("y", 7500)),
                    })

                elif etype in (
                    "player-completed-slayDragon",
                    "player-completed-slayVoidGrub",
                    "player-completed-slayRiftHerald",
                    "player-completed-slayBaron",
                    "player-destroyed-tower",
                ):
                    kind_map = {
                        "player-completed-slayDragon": ("dragon", "Dragon"),
                        "player-completed-slayVoidGrub": ("voidgrub", "Voidgrub"),
                        "player-completed-slayRiftHerald": ("herald", "Rift Herald"),
                        "player-completed-slayBaron": ("baron", "Baron Nashor"),
                        "player-destroyed-tower": ("tower", "Tower"),
                    }
                    ekind, ename = kind_map[etype]
                    actor_name = (actor.get("name") or "").strip()
                    side = actor.get("side") or ""
                    pos = ((actor.get("game") or {}).get("position")) or {}
                    events_list.append({
                        "sec": sec,
                        "type": ekind,
                        "side": side,
                        "actor": actor_name,
                        "label": f"{actor_name} secured {ename}",
                        "x": int(pos.get("x", 7500)),
                        "y": int(pos.get("y", 7500)),
                    })

                elif etype == "team-won-game":
                    winner_id = str(actor.get("id") or "")
                    clock = ((ev.get("target") or {}).get("state") or {}).get("clock") or {}
                    if isinstance(clock, dict) and isinstance(clock.get("currentSeconds"), (int, float)):
                        last_sec = min(last_sec, int(clock["currentSeconds"]))
                    # Freeze game immediately on Nexus explosion — ignore post-game intermission!
                    flush_game()
                    in_game = False
                    if len(replays) >= max_games:
                        return replays

    if in_game and len(replays) < max_games:
        flush_game()
    return replays


def main() -> None:
    data_dir = pathlib.Path(
        os.environ.get("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter")
    ).resolve()
    out_path = pathlib.Path(
        os.environ.get("REPLAYS_OUT", "src/public/data/replays_showcase.json")
    ).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    # Load games & rosters metadata for Cloud9 Kia
    games_by_series: dict[str, dict[int, dict[str, str]]] = collections.defaultdict(dict)
    with open(data_dir / "meta" / "games.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["title"] != "lol" or row["session_valid"].lower() != "true":
                continue
            if row["team1_id"] == CLOUD9_ID or row["team2_id"] == CLOUD9_ID:
                games_by_series[row["series_id"]][int(row["game_number"])] = row

    rosters_by_series_game: dict[tuple[str, int], list[dict[str, str]]] = collections.defaultdict(list)
    with open(data_dir / "meta" / "rosters.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["title"] != "lol":
                continue
            sid = row["series_id"]
            if sid in games_by_series:
                rosters_by_series_game[(sid, int(row["game_number"]))].append(row)

    # Pick 6 most recent diverse Cloud9 Kia opponents (LCS 2026)
    c9_series: list[dict[str, str]] = []
    with open(data_dir / "lol" / "series.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["series_id"] in games_by_series:
                c9_series.append(row)

    c9_series.sort(key=lambda r: r["scheduled_start"], reverse=True)
    selected: list[dict[str, str]] = []
    seen_opps: set[str] = set()
    for s in c9_series:
        opp = s["teams"].replace("Cloud9 Kia", "").replace(" vs ", "").strip()
        if opp not in seen_opps:
            seen_opps.add(opp)
            selected.append(s)
        if len(selected) >= 6:
            break

    all_replays: list[dict[str, Any]] = []
    for s in selected:
        sid = s["series_id"]
        roster_map = {gnum: rosters_by_series_game[(sid, gnum)] for gnum in games_by_series[sid]}
        print(f"Extracting replay: {s['scheduled_start'][:10]} | {s['event']} | {s['teams']} ...")
        reps = extract_game_replay(
            data_dir / s["file"],
            s,
            games_by_series[sid],
            roster_map,
            max_games=1,
        )
        all_replays.extend(reps)

    payload = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "replays": all_replays,
    }
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(all_replays)} playable Cloud9 Kia replays -> {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
