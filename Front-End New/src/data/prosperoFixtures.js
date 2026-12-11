import roomsFixture from './fixtures/rooms/rooms.json';
import freeFixture from './fixtures/rooms/free.json';
import freeHolidayFixture from './fixtures/rooms/free_holiday.json';
import dayFixture from './fixtures/rooms/day.json';
import gridFixture from './fixtures/rooms/grid.json';
import cohortsFixture from './fixtures/rooms/cohorts.json';
import timetableFixture from './fixtures/rooms/timetable.json';
import calendarFixture from './fixtures/rooms/calendar.json';

import facultyListFixture from './fixtures/faculty/list.json';
import facultyStatusFullFixture from './fixtures/faculty/status_full_timetable.json';
import facultyStatusAwayFixture from './fixtures/faculty/status_away.json';
import facultyStatusNoClassFixture from './fixtures/faculty/status_no_class.json';
import facultyStatusOnlyFixture from './fixtures/faculty/status_status_only.json';

export function getRoomsFixture() {
  return roomsFixture;
}

export function getFreeRoomsFixture({ at } = {}) {
  if (at && String(at).startsWith('2026-12-25')) {
    return freeHolidayFixture;
  }
  return freeFixture;
}

export function getRoomGridFixture({ date } = {}) {
  return {
    ...gridFixture,
    date: date || gridFixture.date,
  };
}

export function getRoomDayFixture(classroomId, { date } = {}) {
  if (classroomId === dayFixture.classroomId) {
    return {
      ...dayFixture,
      date: date || dayFixture.date,
    };
  }

  // Derive consistent sample day view for any room present in grid.json without inventing entries
  const gridRoom = gridFixture.rooms.find((r) => r.classroomId === classroomId);
  if (!gridRoom) {
    return {
      classroomId,
      date: date || dayFixture.date,
      dayKind: gridFixture.dayKind,
      label: gridFixture.label,
      classes: [],
      gaps: [{ start: '09:00', end: '19:00' }],
    };
  }

  const classes = [];
  const gaps = [];
  gridRoom.cells.forEach((cell, idx) => {
    const slot = gridFixture.slots[idx];
    if (!slot) return;
    if (cell.state === 'class') {
      classes.push({
        start: slot.start,
        end: slot.end,
        subject: cell.subject || 'Scheduled Class',
        course: 'Sample Cohort',
        semester: null,
        section: null,
        facultyCodes: [],
        status: 'INFERRED',
      });
    } else {
      gaps.push({ start: slot.start, end: slot.end });
    }
  });

  return {
    classroomId,
    date: date || gridFixture.date,
    dayKind: gridFixture.dayKind,
    label: gridFixture.label,
    classes,
    gaps,
  };
}

export function getCohortsFixture() {
  return cohortsFixture;
}

export function getTimetableFixture({ course, semester, section } = {}) {
  return {
    ...timetableFixture,
    course: course || timetableFixture.course,
    semester: semester ?? timetableFixture.semester,
    section: section !== undefined ? section : timetableFixture.section,
  };
}

export function getCalendarFixture() {
  return calendarFixture;
}

export function getFacultyListFixture({ q, dept } = {}) {
  const query = (q || '').trim().toLowerCase();
  const department = (dept || '').trim().toLowerCase();

  const items = facultyListFixture.items.filter((item) => {
    const matchesQ =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.facultyCode.toLowerCase().includes(query);
    const matchesDept =
      !department || (item.department || '').toLowerCase() === department;
    return matchesQ && matchesDept;
  });

  return { items };
}

export function getFacultyStatusFixture(facultyCode, { scenario } = {}) {
  const code = (facultyCode || '').trim().toUpperCase();
  if (code === 'ABT') {
    return facultyStatusFullFixture;
  }
  if (code === 'ABM') {
    return scenario === 'away' ? facultyStatusAwayFixture : facultyStatusNoClassFixture;
  }
  if (code === 'SAMPLE2') {
    return facultyStatusOnlyFixture;
  }
  return null;
}
