#!/usr/bin/env python3
"""FEARLESS WAR ROOM — Cloud9 Kia Deep 2D Match Replay & Broadcast Stats Extractor.

Extracts 6 recent Cloud9 Kia LCS 2026 games from STL_DATA_DIR with:
- Role-ordered 5v5 players (Top, Jgl, Mid, Bot, Sup)
- Smooth 15s movement tracks (x, y)
- Full broadcast box-score per player (K/D/A, KP%, Gold, GPM, CS, CS/m, Damage, DPM, DMG%, Vision, Items)
- Multi-metric team progression curves (Gold Diff, CS Diff, XP Diff, Damage Diff)
- Major timeline events (Kills, Dragons, Voidgrubs, Herald, Baron, Towers)
- Clean Nexus-explosion cutoff (zero post-game intermission dead time)
"""

from __future__ import annotations

import collections
import csv
import datetime as dt
import json
import os
import pathlib
from typing import Any

import zstandard

CLOUD9_ID = "47351"
SAMPLE_INTERVAL_SEC = 15
STATS_INTERVAL_SEC = 30
CURVE_INTERVAL_SEC = 60
ROLE_ORDER = ["Top", "Jgl", "Mid", "Bot", "Sup"]

# Quick role hints for ordering 5v5 broadcast matchups cleanly
CHAMP_ROLE_HINT = {
    "K'Sante": "Top", "Rumble": "Top", "Gnar": "Top", "Renekton": "Top", "Jax": "Top",
    "Ambessa": "Top", "Gwen": "Top", "Sion": "Top", "Ornn": "Top", "Aatrox": "Top",
    "Camille": "Top", "Jayce": "Top", "Yorick": "Top", "Mordekaiser": "Top", "Olaf": "Top",
    "Vi": "Jgl", "Sejuani": "Jgl", "Maokai": "Jgl", "Xin Zhao": "Jgl", "Skarner": "Jgl",
    "Wukong": "Jgl", "Viego": "Jgl", "Nocturne": "Jgl", "Naafiri": "Jgl", "Jarvan IV": "Jgl",
    "Lee Sin": "Jgl", "Pantheon": "Jgl", "Lillia": "Jgl", "Zyra": "Jgl", "Trundle": "Jgl", "Volibear": "Jgl",
    "Azir": "Mid", "Orianna": "Mid", "Taliyah": "Mid", "Ahri": "Mid", "Yone": "Mid",
    "Sylas": "Mid", "Viktor": "Mid", "Hwei": "Mid", "Corki": "Mid", "Syndra": "Mid",
    "LeBlanc": "Mid", "Akali": "Mid", "Ryze": "Mid", "Aurora": "Mid", "Galio": "Mid", "Annie": "Mid", "Cassio": "Mid",
    "Varus": "Bot", "Kalista": "Bot", "Kai'Sa": "Bot", "Ezreal": "Bot", "Jhin": "Bot",
    "Xayah": "Bot", "Jinx": "Bot", "Zeri": "Bot", "Lucian": "Bot", "Ashe": "Bot",
    "Miss Fortune": "Bot", "Caitlyn": "Bot", "Sivir": "Bot", "Aphelios": "Bot", "Yunara": "Bot", "Ziggs": "Bot", "Smolder": "Bot",
    "Rell": "Sup", "Nautilus": "Sup", "Rakan": "Sup", "Alistar": "Sup", "Leona": "Sup",
    "Braum": "Sup", "Renata Glasc": "Sup", "Nami": "Sup", "Lulu": "Sup", "Bard": "Sup",
    "Thresh": "Sup", "Milio": "Sup", "Poppy": "Sup", "Karma": "Sup", "Neeko": "Sup", "Tahm Kench": "Sup",
}


def parse_iso(ts: str | None) -> float | None:
    if not ts:
        return None
    try:
        return dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def assign_5_roles(players: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Assigns unique Top/Jgl/Mid/Bot/Sup roles to a 5-player side and sorts in broadcast order."""
    assigned: dict[str, dict[str, Any]] = {}
    unassigned: list[dict[str, Any]] = []
    for p in players:
        hint = CHAMP_ROLE_HINT.get(p["champ"])
        if hint and hint not in assigned:
            p["role"] = hint
            assigned[hint] = p
        else:
            unassigned.append(p)
    # Fill remaining roles (use lowest CS for Sup if missing)
    unassigned.sort(key=lambda x: -x.get("cs", 0))
    for role in ROLE_ORDER:
        if role not in assigned and unassigned:
            p = unassigned.pop(0) if role != "Sup" else unassigned.pop(-1)
            p["role"] = role
            assigned[role] = p
    return [assigned[r] for r in ROLE_ORDER if r in assigned]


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

    player_pos_raw: dict[str, list[tuple[int, int, int]]] = collections.defaultdict(list)
    player_gold_raw: dict[str, list[tuple[int, int]]] = collections.defaultdict(list)
    # Per-player periodic full-state stats: (sec, k, d, a, cs, gold, dmg, xp, vis)
    player_stats_raw: dict[str, list[tuple[int, int, int, int, int, int, int, int, int]]] = collections.defaultdict(list)
    # Periodic full-state snapshots for CS / XP / Damage progression curves!
    full_snapshots: list[tuple[int, dict[str, Any]]] = []
    final_player_box: dict[str, dict[str, Any]] = {}
    events_list: list[dict[str, Any]] = []
    winner_id = ""

    def flush_game() -> None:
        if not in_game or cur_game_num not in games_meta:
            return
        gmeta = games_meta[cur_game_num]
        duration = max(last_sec, 900)
        dur_min = duration / 60.0
        t1, t2 = gmeta["team1_id"], gmeta["team2_id"]
        blue_id = t1 if gmeta["team1_side"] == "blue" else t2
        red_id = t2 if blue_id == t1 else t1
        blue_name = gmeta["team1_name"] if blue_id == t1 else gmeta["team2_name"]
        red_name = gmeta["team2_name"] if red_id == t2 else gmeta["team1_name"]
        win_id = gmeta["winner_team_id"] or winner_id

        roster_rows = roster_by_game.get(cur_game_num, [])
        blue_players_raw: list[dict[str, Any]] = []
        red_players_raw: list[dict[str, Any]] = []
        blue_pids: set[str] = set()
        red_pids: set[str] = set()

        for r in roster_rows:
            pid = r["player_id"]
            side = r["side"]
            if side == "blue":
                blue_pids.add(pid)
            else:
                red_pids.add(pid)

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

            # Build 30s per-player live statsTrack: [sec, k, d, a, cs, gold, dmg, xp, vis]
            raw_st = sorted(player_stats_raw.get(pid, []), key=lambda x: x[0])
            raw_g = sorted(player_gold_raw.get(pid, []), key=lambda x: x[0])
            stats_track: list[list[int]] = []
            st_idx = 0
            g_idx = 0
            cur_st = [0, 0, 0, 0, 500, 0, 0, 0]  # k, d, a, cs, gold, dmg, xp, vis
            cur_g = 500
            for t_sec in range(0, duration + 1, STATS_INTERVAL_SEC):
                while st_idx < len(raw_st) and raw_st[st_idx][0] <= t_sec:
                    s_row = raw_st[st_idx]
                    cur_st = [s_row[1], s_row[2], s_row[3], s_row[4], s_row[5], s_row[6], s_row[7], s_row[8]]
                    st_idx += 1
                while g_idx < len(raw_g) and raw_g[g_idx][0] <= t_sec:
                    cur_g = raw_g[g_idx][1]
                    g_idx += 1
                gold_val = max(cur_st[4], cur_g)
                stats_track.append([t_sec, cur_st[0], cur_st[1], cur_st[2], cur_st[3], gold_val, cur_st[5], cur_st[6], cur_st[7]])

            box = final_player_box.get(pid, {})
            cs = int(box.get("cs", 0))
            gold = int(box.get("gold", 0))
            dmg = int(box.get("dmg", 0))
            p_obj = {
                "id": pid,
                "name": (r["player_name"] or "").strip(),
                "champ": (r["character_name"] or "").strip(),
                "role": "Flex",
                "side": side,
                "teamId": r["team_id"],
                "kills": int(box.get("kills", 0)),
                "deaths": int(box.get("deaths", 0)),
                "assists": int(box.get("assists", 0)),
                "kp": round(float(box.get("kp", 0.0)), 1),
                "cs": cs,
                "csMin": round(cs / dur_min, 1),
                "gold": gold,
                "gpm": int(box.get("gpm", round(gold / dur_min))),
                "dmg": dmg,
                "dpm": int(box.get("dpm", round(dmg / dur_min))),
                "dmgPct": round(float(box.get("dmgPct", 0.0)), 1),
                "dmgTaken": int(box.get("dmgTaken", 0)),
                "visionScore": round(float(box.get("visionScore", 0.0)), 1),
                "vspm": round(float(box.get("vspm", 0.0)), 2),
                "xp": int(box.get("xp", 0)),
                "items": box.get("items", [])[:6],
                "track": track,
                "statsTrack": stats_track,
            }
            if side == "blue":
                blue_players_raw.append(p_obj)
            else:
                red_players_raw.append(p_obj)

        players_out = assign_5_roles(blue_players_raw) + assign_5_roles(red_players_raw)

        # Build multi-metric progression curves every 60s (Gold, CS, XP, Damage)
        gold_sorted = {
            p["id"]: sorted(player_gold_raw.get(p["id"], []), key=lambda x: x[0])
            for p in players_out
        }
        last_gold = {p["id"]: 500 for p in players_out}
        gold_ptrs = {p["id"]: 0 for p in players_out}

        full_snapshots.sort(key=lambda x: x[0])
        snap_ptr = 0
        cur_snap = {"bCs": 0, "rCs": 0, "bXp": 0, "rXp": 0, "bDmg": 0, "rDmg": 0}

        curves: list[dict[str, int]] = []
        for t_sec in range(0, duration + 1, CURVE_INTERVAL_SEC):
            for p in players_out:
                pid = p["id"]
                arr = gold_sorted[pid]
                ptr = gold_ptrs[pid]
                while ptr < len(arr) and arr[ptr][0] <= t_sec:
                    last_gold[pid] = arr[ptr][1]
                    ptr += 1
                gold_ptrs[pid] = ptr
            while snap_ptr < len(full_snapshots) and full_snapshots[snap_ptr][0] <= t_sec:
                cur_snap = full_snapshots[snap_ptr][1]
                snap_ptr += 1
            b_gold = sum(last_gold[pid] for pid in blue_pids)
            r_gold = sum(last_gold[pid] for pid in red_pids)
            curves.append({
                "sec": t_sec,
                "blueGold": b_gold,
                "redGold": r_gold,
                "diff": b_gold - r_gold,
                "csDiff": cur_snap["bCs"] - cur_snap["rCs"],
                "xpDiff": cur_snap["bXp"] - cur_snap["rXp"],
                "dmgDiff": cur_snap["bDmg"] - cur_snap["rDmg"],
            })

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
            "goldCurve": curves,
            "report": {"insights": [], "improvements": []},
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
                    player_stats_raw.clear()
                    full_snapshots.clear()
                    final_player_box.clear()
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
                    if pid and isinstance(g, dict):
                        pos = g.get("position")
                        if isinstance(pos, dict) and isinstance(pos.get("x"), (int, float)):
                            player_pos_raw[pid].append((sec, int(pos["x"]), int(pos["y"])))
                        nw = g.get("totalMoneyEarned") or g.get("netWorth")
                        if isinstance(nw, (int, float)) and nw > 0:
                            player_gold_raw[pid].append((sec, int(nw)))

                # Capture full-state snapshots for CS/XP/DMG curves + final player box scores
                if ev.get("includesFullState"):
                    st_games = (ev.get("seriesState") or {}).get("games") or []
                    for sg in st_games:
                        if int(sg.get("sequenceNumber") or 0) == cur_game_num:
                            bCs = rCs = bXp = rXp = bDmg = rDmg = 0
                            for st_team in sg.get("teams") or []:
                                side = st_team.get("side") or ""
                                for sp in st_team.get("players") or []:
                                    spid = str(sp.get("id") or "")
                                    uk = sp.get("unitKills") or []
                                    cs = sum(int(u.get("count") or 0) for u in uk if u.get("unitName") in ("minion", "neutralMinion"))
                                    xp = int(sp.get("experiencePoints") or 0)
                                    dmg = int(sp.get("damageDealt") or 0)
                                    if side == "blue":
                                        bCs += cs; bXp += xp; bDmg += dmg
                                    else:
                                        rCs += cs; rXp += xp; rDmg += dmg
                                    items_raw = ((sp.get("inventory") or {}).get("items")) or []
                                    items_names = [it.get("name") for it in items_raw if it.get("name") and it.get("equipped")]
                                    k_val = int(sp.get("kills") or 0)
                                    d_val = int(sp.get("deaths") or 0)
                                    a_val = int(sp.get("killAssistsGiven") or 0)
                                    g_val = int(sp.get("totalMoneyEarned") or sp.get("netWorth") or 0)
                                    v_val = int(round(float(sp.get("visionScore") or 0.0)))
                                    player_stats_raw[spid].append((sec, k_val, d_val, a_val, cs, g_val, dmg, xp, v_val))
                                    final_player_box[spid] = {
                                        "kills": k_val,
                                        "deaths": d_val,
                                        "assists": a_val,
                                        "kp": float(sp.get("killParticipation") or 0.0),
                                        "cs": cs,
                                        "gold": g_val,
                                        "gpm": float(sp.get("moneyPerMinute") or 0.0),
                                        "dmg": dmg,
                                        "dpm": float(sp.get("damagePerMinute") or 0.0),
                                        "dmgPct": float(sp.get("damagePercentage") or 0.0),
                                        "dmgTaken": int(sp.get("damageTaken") or 0),
                                        "visionScore": float(sp.get("visionScore") or 0.0),
                                        "vspm": float(sp.get("visionScorePerMinute") or 0.0),
                                        "xp": xp,
                                        "items": items_names,
                                    }
                            full_snapshots.append((sec, {"bCs": bCs, "rCs": rCs, "bXp": bXp, "rXp": rXp, "bDmg": bDmg, "rDmg": rDmg}))
                            break

                if etype == "player-killed-player":
                    target = (ev.get("target") or {}).get("state") or {}
                    killer_name = (actor.get("name") or "").strip()
                    victim_name = (target.get("name") or "").strip()
                    side = actor.get("side") or ""
                    pos = ((actor.get("game") or {}).get("position")) or {}
                    events_list.append({
                        "sec": sec, "type": "kill", "side": side,
                        "actor": killer_name, "target": victim_name,
                        "label": f"{killer_name} eliminated {victim_name}",
                        "x": int(pos.get("x", 7500)), "y": int(pos.get("y", 7500)),
                    })
                elif etype in (
                    "player-completed-slayInfernalDrake",
                    "player-completed-slayMountainDrake",
                    "player-completed-slayOceanDrake",
                    "player-completed-slayCloudDrake",
                    "player-completed-slayHextechDrake",
                    "player-completed-slayChemtechDrake",
                    "player-completed-slayElderDragon",
                    "player-completed-slayVoidGrub",
                    "player-completed-slayRiftHerald",
                    "player-completed-slayBaron",
                    "player-destroyed-tower",
                ):
                    kind_map = {
                        "player-completed-slayInfernalDrake": ("dragon", "Infernal Drake", "infernal"),
                        "player-completed-slayMountainDrake": ("dragon", "Mountain Drake", "mountain"),
                        "player-completed-slayOceanDrake": ("dragon", "Ocean Drake", "ocean"),
                        "player-completed-slayCloudDrake": ("dragon", "Cloud Drake", "cloud"),
                        "player-completed-slayHextechDrake": ("dragon", "Hextech Drake", "hextech"),
                        "player-completed-slayChemtechDrake": ("dragon", "Chemtech Drake", "chemtech"),
                        "player-completed-slayElderDragon": ("dragon", "Elder Dragon", "elder"),
                        "player-completed-slayVoidGrub": ("voidgrub", "Voidgrub", None),
                        "player-completed-slayRiftHerald": ("herald", "Rift Herald", None),
                        "player-completed-slayBaron": ("baron", "Baron Nashor", None),
                        "player-destroyed-tower": ("tower", "Tower", None),
                    }
                    ekind, ename, drake_el = kind_map[etype]
                    actor_name = (actor.get("name") or "").strip()
                    side = actor.get("side") or ""
                    pos = ((actor.get("game") or {}).get("position")) or {}
                    ev_obj: dict[str, Any] = {
                        "sec": sec, "type": ekind, "side": side,
                        "actor": actor_name, "label": f"{actor_name} secured {ename}",
                        "x": int(pos.get("x", 7500)), "y": int(pos.get("y", 7500)),
                    }
                    if drake_el:
                        ev_obj["dragonType"] = drake_el
                    events_list.append(ev_obj)
                elif etype == "team-won-game":
                    winner_id = str(actor.get("id") or "")
                    clock = ((ev.get("target") or {}).get("state") or {}).get("clock") or {}
                    if isinstance(clock, dict) and isinstance(clock.get("currentSeconds"), (int, float)):
                        last_sec = min(last_sec, int(clock["currentSeconds"]))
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
        print(f"Extracting deep replay: {s['scheduled_start'][:10]} | {s['teams']} ...")
        all_replays.extend(
            extract_game_replay(data_dir / s["file"], s, games_by_series[sid], roster_map, max_games=1)
        )

    payload = {"generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(), "replays": all_replays}
    out_path.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(all_replays)} deep Cloud9 replays -> {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
