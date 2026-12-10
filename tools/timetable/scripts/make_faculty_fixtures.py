"""Build example responses (contract fixtures) for the faculty finder (M4).

Class data comes from the real timetable (which teacher teaches what, when). Names, departments and
emails are SAMPLES, because real names are collected only when faculty verify and opt in.

Run from tools/timetable:  python3 scripts/make_faculty_fixtures.py
"""

import json
import sys
from pathlib import Path

import make_rooms_fixtures as m

OUT = m.OUT.parent / "faculty"
DAY = "Tuesday"
DATE = "2026-12-08"


def write(name, obj):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("wrote", name)


def classes_for(rows, code, day):
    out = [r for r in rows if code in r["faculty"] and r["day"] == day and r["status"] != "UNVALIDATED"]
    return sorted(out, key=lambda r: r["start"])


def state_at(rows, code, hhmm_at):
    t = m.mins(hhmm_at)
    for r in classes_for(rows, code, DAY):
        if m.mins(r["start"]) <= t < m.mins(r["end"]):
            return r
    return None


def main() -> int:
    rows = m.load()
    # a teacher with a Tuesday class at 09:20 in a classroom, and a different one with none then
    in_class_code, in_class_row = None, None
    for r in rows:
        if r["day"] == DAY and r["room"] and r["start"] and m.mins(r["start"]) <= m.mins("09:20") < m.mins(r["end"]) and len(r["faculty"]) == 1:
            in_class_code, in_class_row = r["faculty"][0], r; break
    assert in_class_code, "no suitable class found"
    busy_codes = {c for r in rows if r["day"] == DAY and r["start"] and m.mins(r["start"]) <= m.mins("09:20") < m.mins(r["end"]) for c in r["faculty"]}
    free_code = next(c for c in sorted({c for r in rows for c in r["faculty"]}) if c not in busy_codes and classes_for(rows, c, DAY))
    at = f"{DATE}T09:20:00+05:30"
    name = lambda c: f"Sample Faculty {c}"

    room, until = in_class_row["room"], in_class_row["end"]
    label_full = f"In class · {room} · till {until}"
    write("status_status_only.json", {"facultyCode": in_class_code, "name": name(in_class_code),
        "department": "Sample Department", "at": at, "state": "in_class", "label": "In class",
        "visibility": "status_only"})
    write("status_status_and_room.json", {"facultyCode": in_class_code, "name": name(in_class_code),
        "department": "Sample Department", "at": at, "state": "in_class", "label": label_full,
        "visibility": "status_and_room", "room": room, "until": until})
    write("status_full_timetable.json", {"facultyCode": in_class_code, "name": name(in_class_code),
        "department": "Sample Department", "at": at, "state": "in_class", "label": label_full,
        "visibility": "full_timetable", "room": room, "until": until,
        "today": [{"start": r["start"], "end": r["end"], "subject": r["subject"], "room": r["room"],
                   "course": r["course"], "semester": r["semester"], "section": r["section"]}
                  for r in classes_for(rows, in_class_code, DAY)]})
    write("status_no_class.json", {"facultyCode": free_code, "name": name(free_code),
        "department": "Sample Department", "at": at, "state": "no_class", "label": "No class scheduled",
        "visibility": "status_and_room", "room": None, "until": None})
    write("status_away.json", {"facultyCode": free_code, "name": name(free_code), "department": "Sample Department",
        "at": at, "state": "away", "label": "Away · until 3 pm", "visibility": "status_and_room",
        "room": None, "until": "15:00"})
    write("list.json", {"items": [
        json.loads((OUT / "status_status_and_room.json").read_text()),
        json.loads((OUT / "status_no_class.json").read_text()),
        json.loads((OUT / "status_status_only.json").read_text()) | {"facultyCode": "SAMPLE2", "name": "Sample Faculty SAMPLE2"}]})
    write("me.json", {"facultyCode": in_class_code, "fullName": name(in_class_code),
        "department": "Sample Department", "email": "faculty.sample@example.com",
        "consent": {"status": "granted", "visibility": "status_and_room",
                    "grantedAt": "2026-12-05T09:00:00+05:30", "revokedAt": None, "consentTextVersion": "v1"},
        "away": [{"id": "01SAMPLEAWAYENTRY00000001", "fromAt": "2026-12-09T09:00:00+05:30",
                  "untilAt": "2026-12-09T15:00:00+05:30", "note": "On leave"}]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
