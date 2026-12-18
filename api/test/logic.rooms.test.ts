import { describe, it, expect } from "vitest";
import { freeRooms, roomDay, type FreeRoomsInput } from "../src/logic/rooms";
import { freeRoomsResponse, roomDayResponse } from "../src/contracts/rooms";
import type { CalendarRow } from "../src/logic/calendar";
import { entry, rooms } from "./helpers";

// 2026-12-08 is a Tuesday.
const base = (o: Partial<FreeRoomsInput> = {}): FreeRoomsInput => ({
  termId: "T1", termName: "Test term", timetableUpdatedAt: "2026-12-05T12:00:00+05:30",
  entries: [], rooms, calendar: [], date: "2026-12-08", time: "10:00", minutes: 50, ...o,
});
const ids = (r: ReturnType<typeof freeRooms>) => r.rooms.map((x) => x.classroomId);

describe("freeRooms", () => {
  it("a room with a class in the window is not listed", () => {
    const r = freeRooms(base({ entries: [entry({ start: "10:00", end: "10:50", roomIds: ["CR-01"] })] }));
    expect(ids(r)).toEqual(["CR-02", "CR-03"]);
  });
  it("back-to-back: class ends exactly when the window starts, room is listed", () => {
    const r = freeRooms(base({ entries: [entry({ start: "09:00", end: "10:00", roomIds: ["CR-01"] })] }));
    expect(ids(r)).toContain("CR-01");
  });
  it("class starts exactly when the window ends, room is listed with freeUntil", () => {
    const r = freeRooms(base({ entries: [entry({ start: "10:50", end: "11:40", roomIds: ["CR-01"] })] }));
    expect(r.rooms.find((x) => x.classroomId === "CR-01")?.freeUntil).toBe("10:50");
  });
  it("a class that starts inside the window blocks the room", () => {
    const r = freeRooms(base({ entries: [entry({ start: "10:30", end: "11:20", roomIds: ["CR-01"] })] }));
    expect(ids(r)).not.toContain("CR-01");
  });
  it("freeUntil is null when there is no later class", () => {
    expect(freeRooms(base()).rooms.every((x) => x.freeUntil === null)).toBe(true);
  });
  it("another day's class does not count", () => {
    const r = freeRooms(base({ entries: [entry({ day: "Wednesday", roomIds: ["CR-01"] })] }));
    expect(ids(r)).toContain("CR-01");
  });
  it("only classes of the chosen term count (term switch)", () => {
    const old = entry({ termId: "OLD", roomIds: ["CR-01"] });
    expect(ids(freeRooms(base({ entries: [old] })))).toContain("CR-01");
    expect(ids(freeRooms(base({ entries: [old], termId: "OLD" })))).not.toContain("CR-01");
  });
  it("UNVALIDATED rows are never counted but are reported", () => {
    const bad = entry({ status: "UNVALIDATED", start: null, end: null, roomIds: ["CR-01"] });
    const good = entry({ roomIds: ["CR-02"] });
    const r = freeRooms(base({ entries: [bad, good] }));
    expect(ids(r)).toContain("CR-01");
    expect(r.basis).toEqual({ countedSlots: 1, excludedUnvalidatedSlots: 1 });
  });
  it("INFERRED rows count like CONFIRMED rows", () => {
    const r = freeRooms(base({ entries: [entry({ status: "INFERRED", roomIds: ["CR-01"] })] }));
    expect(ids(r)).not.toContain("CR-01");
  });
  it("a class in a lab (no classroom id) blocks no classroom", () => {
    const r = freeRooms(base({ entries: [entry({ venueRaw: "VFX Lab", roomIds: [] })] }));
    expect(ids(r)).toEqual(["CR-01", "CR-02", "CR-03"]);
  });
  it("a composite venue blocks the named classroom", () => {
    const r = freeRooms(base({ entries: [entry({ venueRaw: "OD/CR 02", roomIds: ["CR-02"] })] }));
    expect(ids(r)).not.toContain("CR-02");
  });

  describe("calendar", () => {
    const cal = (c: Partial<CalendarRow> & { date: string }): CalendarRow =>
      ({ kind: "teaching", label: null, followsDay: null, ...c });
    const busyTuesday = [entry({ day: "Tuesday", roomIds: ["CR-01"] })];

    it("holiday: no classes run, label is returned", () => {
      const r = freeRooms(base({ entries: busyTuesday, calendar: [cal({ date: "2026-12-08", kind: "holiday", label: "Test Holiday" })] }));
      expect(r.dayKind).toBe("holiday");
      expect(r.label).toBe("Test Holiday");
      expect(ids(r)).toContain("CR-01");
    });
    it("swapped day: Saturday follows Wednesday", () => {
      const wed = [entry({ day: "Wednesday", roomIds: ["CR-01"] })];
      const c = [cal({ date: "2026-12-12", followsDay: "Wednesday", label: "Saturday follows Wednesday" })];
      const r = freeRooms(base({ entries: wed, calendar: c, date: "2026-12-12" }));
      expect(r.day).toBe("Wednesday");
      expect(ids(r)).not.toContain("CR-01");
    });
    it("unknown calendar day: normal timetable used, calendarKnown is false with a warning", () => {
      const r = freeRooms(base({ entries: busyTuesday }));
      expect(r.calendarKnown).toBe(false);
      expect(r.warning).toMatch(/not loaded/i);
      expect(ids(r)).not.toContain("CR-01");
    });
    it("known teaching day has no warning", () => {
      const r = freeRooms(base({ entries: busyTuesday, calendar: [cal({ date: "2026-12-08" })] }));
      expect(r.calendarKnown).toBe(true);
      expect(r.warning).toBeNull();
    });
    it("unlisted weekday inside covered calendar span resolves as normal teaching day without warning", () => {
      const span = [
        cal({ date: "2026-12-01", kind: "teaching" }),
        cal({ date: "2026-12-25", kind: "holiday", label: "Christmas" }),
      ];
      const covered = freeRooms(base({ entries: busyTuesday, calendar: span, date: "2026-12-08" }));
      expect(covered.dayKind).toBe("teaching");
      expect(covered.calendarKnown).toBe(true);
      expect(covered.warning).toBeNull();
      expect(ids(covered)).not.toContain("CR-01");

      const sun = freeRooms(base({ entries: busyTuesday, calendar: span, date: "2026-12-13" }));
      expect(sun.dayKind).toBe("no_class");
      expect(sun.calendarKnown).toBe(true);

      const uncovered = freeRooms(base({ entries: busyTuesday, calendar: span, date: "2027-01-05" }));
      expect(uncovered.calendarKnown).toBe(false);
      expect(uncovered.warning).toMatch(/not loaded/i);
    });
    it("exam day: timetable still used, with a warning", () => {
      const r = freeRooms(base({ entries: busyTuesday, calendar: [cal({ date: "2026-12-08", kind: "exam" })] }));
      expect(r.dayKind).toBe("exam");
      expect(r.warning).toMatch(/exam/i);
      expect(ids(r)).not.toContain("CR-01");
    });
    it("Sunday is not a teaching day", () => {
      const r = freeRooms(base({ entries: [entry({ day: "Sunday", roomIds: ["CR-01"] })], date: "2026-12-13" }));
      expect(r.dayKind).toBe("no_class");
      expect(ids(r)).toContain("CR-01");
    });
  });

  describe("overrides and hours", () => {
    it("a one-off block makes the room busy", () => {
      const r = freeRooms(base({ overrides: [{ classroomId: "CR-03", date: "2026-12-08", start: "10:00", end: "12:00", reason: "Maintenance" }] }));
      expect(ids(r)).not.toContain("CR-03");
    });
    it("a block on another date does not matter", () => {
      const r = freeRooms(base({ overrides: [{ classroomId: "CR-03", date: "2026-12-09", start: "10:00", end: "12:00", reason: null }] }));
      expect(ids(r)).toContain("CR-03");
    });
    it("a 'freed' override cancels the class it overlaps: the room is listed again", () => {
      const classes = [entry({ start: "10:00", end: "10:50", roomIds: ["CR-01"] })];
      const freed = [{ classroomId: "CR-01", date: "2026-12-08", start: "10:00", end: "10:50", kind: "freed" as const, reason: "Class cancelled" }];
      expect(ids(freeRooms(base({ entries: classes })))).not.toContain("CR-01");
      expect(ids(freeRooms(base({ entries: classes, overrides: freed })))).toContain("CR-01");
    });
    it("a 'freed' override on another date or room changes nothing", () => {
      const classes = [entry({ start: "10:00", end: "10:50", roomIds: ["CR-01"] })];
      const other = [{ classroomId: "CR-01", date: "2026-12-09", start: "10:00", end: "10:50", kind: "freed" as const, reason: null },
        { classroomId: "CR-02", date: "2026-12-08", start: "10:00", end: "10:50", kind: "freed" as const, reason: null }];
      expect(ids(freeRooms(base({ entries: classes, overrides: other })))).not.toContain("CR-01");
    });
    it("outside college hours returns no rooms and says why", () => {
      for (const time of ["08:30", "19:00", "21:00"]) {
        const r = freeRooms(base({ time }));
        expect(r.rooms, time).toEqual([]);
        expect(r.warning).toMatch(/outside college hours/i);
      }
    });
  });

  it("result matches the API contract and never says empty or vacant", () => {
    const r = freeRooms(base({ entries: [entry({ roomIds: ["CR-01"] })], calendar: [{ date: "2026-12-08", kind: "teaching", label: null, followsDay: null }] }));
    expect(freeRoomsResponse.safeParse(r).success).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/\b(empty|vacant)\b/i);
  });
});

describe("roomDay", () => {
  const inp = (entries = [
    entry({ start: "09:00", end: "09:50", roomIds: ["CR-01"], subject: "First" }),
    entry({ start: "11:00", end: "11:50", roomIds: ["CR-01"], subject: "Second" }),
    entry({ start: "11:30", end: "12:20", roomIds: ["CR-01"], subject: "Overlapping" }),
    entry({ start: "10:00", end: "10:50", roomIds: ["CR-02"], subject: "Other room" }),
  ]) => ({ termId: "T1", entries, calendar: [], classroomId: "CR-01", date: "2026-12-08" });

  it("lists classes in time order and the gaps between them", () => {
    const r = roomDay(inp());
    expect(r.classes.map((c) => c.subject)).toEqual(["First", "Second", "Overlapping"]);
    expect(r.gaps).toEqual([{ start: "09:50", end: "11:00" }, { start: "12:20", end: "19:00" }]);
  });
  it("a holiday has no classes and the whole day is a gap", () => {
    const r = roomDay({ ...inp(), calendar: [{ date: "2026-12-08", kind: "holiday", label: "H", followsDay: null }] });
    expect(r.classes).toEqual([]);
    expect(r.gaps).toEqual([{ start: "09:00", end: "19:00" }]);
  });
  it("a one-off block shows up as busy time", () => {
    const r = roomDay({ ...inp([]), overrides: [{ classroomId: "CR-01", date: "2026-12-08", start: "13:00", end: "14:00", reason: null }] });
    expect(r.gaps).toEqual([{ start: "09:00", end: "13:00" }, { start: "14:00", end: "19:00" }]);
  });
  it("a freed override removes that class from the day and opens the gap", () => {
    const freed = [{ classroomId: "CR-01", date: "2026-12-08", start: "11:00", end: "11:50", kind: "freed" as const, reason: null }];
    const r = roomDay({ ...inp(), overrides: freed });
    expect(r.classes.map((c) => c.subject)).toEqual(["First"]); // "Second" and "Overlapping" both overlap 11:00-11:50
    expect(r.gaps).toEqual([{ start: "09:50", end: "19:00" }]);
  });
  it("matches the API contract", () => {
    expect(roomDayResponse.safeParse(roomDay(inp())).success).toBe(true);
  });
});
