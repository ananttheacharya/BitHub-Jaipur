"""Build example responses (contract fixtures) for the rooms endpoints (M3).

Reads data/processed/master_timetable.csv and writes JSON files into
api/test/fixtures/rooms/. The examples come from the real timetable, so
Harshita builds screens against believable data.

Rules used here (the ones MODULES.md M3 proposes; decisions pending with Anant):
  - times with no AM/PM: 8:00-11:59 = AM, 12:xx = PM, 1:00-7:59 = PM  -> INFERRED
  - times with AM/PM written out                                    -> CONFIRMED
  - venue spellings come from data/venue_aliases.csv (C3, C 3, CR3, CR 03, CR-03 -> CR-03)
  - only CR-01..CR-14 are searchable classrooms (CR-15 to be added by hand)

Run from tools/timetable:  python3 scripts/make_rooms_fixtures.py
"""

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
MASTER = HERE / "data" / "processed" / "master_timetable.csv"
OUT = HERE.parent.parent / "api" / "test" / "fixtures" / "rooms"

TERM = "Odd semester 2026"
UPDATED_AT = "2026-12-05T12:00:00+05:30"  # sample value, set by the real import
ROOM_NUMBERS = range(1, 15)

TIME_RE = re.compile(r"(\d{1,2}):(\d{2})\s*(AM|PM)?", re.I)


def rule_hour(h: int) -> int:
    """Hour of day (24h) for a time with no AM/PM."""
    return h if 8 <= h <= 11 else (12 if h == 12 else h + 12)


def parse_time(raw: str):
    """-> (start 'HH:MM', end 'HH:MM', status) or (None, None, 'UNVALIDATED')."""
    parts = re.split(r"\s*[–-]\s*", raw.strip())
    if len(parts) != 2:
        return None, None, "UNVALIDATED"
    out = []
    for p in parts:
        m = TIME_RE.fullmatch(p.strip())
        if not m:
            return None, None, "UNVALIDATED"
        h, mi, ap = int(m.group(1)), int(m.group(2)), m.group(3)
        if ap:
            h = (h % 12) + (12 if ap.upper() == "PM" else 0)
        else:
            h = rule_hour(h)
        out.append((h, mi))
    start, end = out
    if end <= start:
        return None, None, "UNVALIDATED"
    explicit = bool(re.search(r"AM|PM", raw, re.I))
    return (f"{start[0]:02d}:{start[1]:02d}", f"{end[0]:02d}:{end[1]:02d}",
            "CONFIRMED" if explicit else "INFERRED")


def _load_aliases():
    """venue_aliases.csv is the single source of truth for room-name spellings (same file the API uses)."""
    exact, loose = {}, {}
    with open(HERE / "data" / "venue_aliases.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            exact[" ".join(r["alias_name"].split()).upper()] = r["canonical_classroom_id"].strip()
            loose[re.sub(r"[^A-Z0-9]", "", r["alias_name"].upper())] = r["canonical_classroom_id"].strip()
    return exact, loose


_EXACT, _LOOSE = _load_aliases()


def room_id(venue: str):
    return (_EXACT.get(" ".join(venue.split()).upper())
            or _LOOSE.get(re.sub(r"[^A-Z0-9]", "", venue.upper())))


def room_ids(venue: str):
    """Mirror api/src/logic/aliases.ts resolveVenue with compositeCountsAsBusy=True."""
    whole = room_id(venue)
    if whole:
        return [whole]
    if "/" not in venue:
        return []
    found = []
    for part in venue.split("/"):
        rid = room_id(part)
        if rid and rid not in found:
            found.append(rid)
    return found


def mins(hhmm: str) -> int:
    return int(hhmm[:2]) * 60 + int(hhmm[3:])


def codes(raw: str):
    return [c.strip() for c in re.split(r"[/,&+]", raw) if c.strip()]


def load():
    rows = []
    with open(MASTER, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            s, e, status = parse_time(r["time"])
            rids = room_ids(r["venue"])
            rows.append({
                "course": r["course"], "semester": int(r["semester"]) if r["semester"].isdigit() else None,
                "section": r["section"] or None, "day": r["day"], "start": s, "end": e,
                "status": status, "subject": r["subject"], "faculty": codes(r["faculty_code"]),
                "venue": r["venue"], "rooms": rids, "room": rids[0] if rids else None,
            })
    return rows


def write(name, obj):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote", name)


def main() -> int:
    rows = load()
    counted = [r for r in rows if r["status"] in ("CONFIRMED", "INFERRED")]
    excluded = len(rows) - len(counted)
    print(f"rows={len(rows)} counted={len(counted)} unvalidated={excluded}")
    print("inferred:", sum(r["status"] == "INFERRED" for r in rows),
          "confirmed:", sum(r["status"] == "CONFIRMED" for r in rows))
    starts = sorted(r["start"] for r in counted)
    ends = sorted(r["end"] for r in counted)
    print("earliest start", starts[0], "latest end", ends[-1])
    college_start, college_end = "09:00", "19:00"

    rooms = [{"classroomId": f"CR-{n:02d}", "displayName": f"Classroom {n:02d}",
              "building": None, "floor": None, "capacity": None, "venueType": "CLASSROOM"}
             for n in ROOM_NUMBERS]
    write("rooms.json", {"rooms": rooms})

    def free_rooms(day, at, minutes):
        w0 = mins(at); w1 = w0 + minutes
        out = []
        for rm in rooms:
            busy = [r for r in counted if rm["classroomId"] in r["rooms"] and r["day"] == day
                    and mins(r["start"]) < w1 and mins(r["end"]) > w0]
            if busy:
                continue
            later = sorted((mins(r["start"]) for r in counted if rm["classroomId"] in r["rooms"]
                            and r["day"] == day and mins(r["start"]) >= w1))
            until = f"{later[0]//60:02d}:{later[0]%60:02d}" if later else None
            out.append({**{k: rm[k] for k in ("classroomId", "displayName", "building", "floor", "capacity")},
                        "freeUntil": until})
        return out

    day, at, minutes = "Tuesday", "15:15", 50
    write("free.json", {
        "at": f"2026-12-08T{at}:00+05:30", "day": day, "dayKind": "teaching", "label": None,
        "warning": None, "calendarKnown": True, "term": TERM, "timetableUpdatedAt": UPDATED_AT,
        "basis": {"countedSlots": len(counted), "excludedUnvalidatedSlots": excluded},
        "rooms": free_rooms(day, at, minutes)})
    write("free_holiday.json", {  # SAMPLE: holiday labels come from calendar.csv, not yet collected
        "at": "2026-12-25T15:15:00+05:30", "day": "Friday", "dayKind": "holiday",
        "label": "Christmas (sample)", "warning": None, "calendarKnown": True, "term": TERM,
        "timetableUpdatedAt": UPDATED_AT,
        "basis": {"countedSlots": len(counted), "excludedUnvalidatedSlots": excluded},
        "rooms": [{**{k: rm[k] for k in ("classroomId", "displayName", "building", "floor", "capacity")},
                   "freeUntil": None} for rm in rooms]})

    # a busy room on Tuesday for the room-day example
    by_room = defaultdict(list)
    for r in counted:
        if r["day"] == day:
            for rid in r["rooms"]:
                by_room[rid].append(r)
    best = max(by_room, key=lambda k: len(by_room[k]))
    cls = sorted(by_room[best], key=lambda r: r["start"])
    gaps, cur = [], mins(college_start)
    for r in cls:
        if mins(r["start"]) > cur:
            gaps.append({"start": f"{cur//60:02d}:{cur%60:02d}", "end": r["start"]})
        cur = max(cur, mins(r["end"]))
    if cur < mins(college_end):
        gaps.append({"start": f"{cur//60:02d}:{cur%60:02d}", "end": college_end})
    write("day.json", {"classroomId": best, "date": "2026-12-08", "dayKind": "teaching", "label": None,
        "classes": [{"start": r["start"], "end": r["end"], "subject": r["subject"], "course": r["course"],
                     "semester": r["semester"], "section": r["section"], "facultyCodes": r["faculty"],
                     "status": r["status"]} for r in cls],
        "gaps": gaps})

    # grid: hourly columns
    hours = list(range(9, 19))
    slots = [{"start": f"{h:02d}:00", "end": f"{h+1:02d}:00"} for h in hours]
    grid_rooms = []
    for rm in rooms:
        cells = []
        for h in hours:
            hit = [r for r in counted if rm["classroomId"] in r["rooms"] and r["day"] == day
                   and mins(r["start"]) < (h + 1) * 60 and mins(r["end"]) > h * 60]
            cells.append({"state": "class" if hit else "no_class",
                          "subject": hit[0]["subject"] if hit else None})
        grid_rooms.append({"classroomId": rm["classroomId"], "displayName": rm["displayName"], "cells": cells})
    write("grid.json", {"date": "2026-12-08", "day": day, "dayKind": "teaching", "label": None,
                         "term": TERM, "timetableUpdatedAt": UPDATED_AT, "slots": slots, "rooms": grid_rooms})

    # cohorts + one timetable
    cohorts = sorted({(r["course"], r["semester"], r["section"]) for r in rows},
                     key=lambda c: (c[0], c[1] or 0, c[2] or ""))
    write("cohorts.json", {"cohorts": [{"course": c, "semester": s, "section": sec} for c, s, sec in cohorts]})
    pick = next((c for c in cohorts if c[0].startswith("B.Tech CSE") and c[1] == 5), cohorts[0])
    order = {d: i for i, d in enumerate(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])}
    ents = sorted((r for r in rows if (r["course"], r["semester"], r["section"]) == pick),
                  key=lambda r: (order.get(r["day"], 9), r["start"] or "99"))
    write("timetable.json", {"course": pick[0], "semester": pick[1], "section": pick[2], "term": TERM,
        "timetableUpdatedAt": UPDATED_AT,
        "entries": [{"day": r["day"], "start": r["start"], "end": r["end"], "subject": r["subject"],
                     "facultyCodes": r["faculty"], "classroomId": r["room"], "venueRaw": r["venue"],
                     "status": r["status"]} for r in ents]})

    write("calendar.json", {"term": TERM, "days": [  # SAMPLE until calendar.csv is collected
        {"date": "2026-12-07", "kind": "teaching", "label": None, "followsDay": None},
        {"date": "2026-12-08", "kind": "teaching", "label": None, "followsDay": None},
        {"date": "2026-12-12", "kind": "teaching", "label": "Saturday follows Wednesday (sample)", "followsDay": "Wednesday"},
        {"date": "2026-12-25", "kind": "holiday", "label": "Christmas (sample)", "followsDay": None}]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
