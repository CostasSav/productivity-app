import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as m from '../src/db/meetings';

const AT = '2026-12-16T10:00:00.000Z';
const LATER = '2026-12-16T11:00:00.000Z';
const fixture = (): m.MeetingData => ({ notes: [{ id: 1 }, { id: 2 }], meetings: [], _meetingSeq: 0 });
const fails = (fn: () => unknown, status: number) =>
  assert.throws(fn, (e: unknown) => e instanceof m.MeetingError && e.status === status);
const local = { kind: 'local', title: 'Synthetic sync', start: '2026-12-17T09:00:00Z', end: '2026-12-17T09:30:00Z' };
const external = { kind: 'external', externalId: 'abc123', feedId: 'work', sourceTitle: 'Busy', start: '2026-12-17T13:00:00Z', end: '2026-12-17T14:00:00Z' };

test('local meeting: created with a note, times normalized', () => {
  const data = fixture();
  const meeting = m.createMeeting(data, { ...local, title: '  Synthetic sync  ', noteId: 1 }, AT);
  assert.deepEqual(meeting, {
    id: 1, kind: 'local', externalId: null, feedId: null, title: 'Synthetic sync', sourceTitle: null,
    start: '2026-12-17T09:00:00.000Z', end: '2026-12-17T09:30:00.000Z', allDay: false, noteId: 1, createdAt: AT, updatedAt: AT,
  });
  assert.equal(data._meetingSeq, 1);
});

test('validation: title, times, kind and note', () => {
  const data = fixture();
  fails(() => m.createMeeting(data, { ...local, title: ' ' }, AT), 400);
  fails(() => m.createMeeting(data, { ...local, end: local.start }, AT), 400);
  fails(() => m.createMeeting(data, { ...local, start: 'tomorrow' }, AT), 400);
  fails(() => m.createMeeting(data, { ...local, end: '2027-01-17T09:00:00Z' }, AT), 400);
  fails(() => m.createMeeting(data, { ...local, kind: 'other' }, AT), 400);
  fails(() => m.createMeeting(data, { ...local, noteId: 99 }, AT), 404);
  fails(() => m.createMeeting(data, { ...external, externalId: '../x' }, AT), 400);
  fails(() => m.createMeeting(data, { ...external, feedId: 'Bad Feed' }, AT), 400);
  // An external record must carry something.
  fails(() => m.createMeeting(data, external, AT), 400);
  assert.equal(data.meetings.length, 0);
});

test('external: one record per occurrence, title over the feed title', () => {
  const data = fixture();
  const first = m.createMeeting(data, { ...external, title: 'Synthetic 1:1' }, AT);
  assert.equal(m.displayTitle(first), 'Synthetic 1:1');
  const again = m.createMeeting(data, { ...external, sourceTitle: 'Busy (moved)', start: '2026-12-17T15:00:00Z', end: '2026-12-17T16:00:00Z', noteId: 2 }, LATER);
  assert.equal(again.id, first.id);
  assert.equal(data.meetings.length, 1);
  assert.equal(again.title, 'Synthetic 1:1'); // kept: not sent
  assert.equal(again.noteId, 2);
  assert.equal(again.sourceTitle, 'Busy (moved)');
  assert.equal(again.start, '2026-12-17T15:00:00.000Z');
  assert.equal(m.displayTitle({ title: null, sourceTitle: null }), 'Busy');
});

test('update: rename, relink, move a local box; feed times are read-only', () => {
  const data = fixture();
  const box = m.createMeeting(data, local, AT);
  const moved = m.updateMeeting(data, box.id, { title: 'Renamed', noteId: 2, start: '2026-12-17T10:00:00Z', end: '2026-12-17T11:00:00Z' }, LATER)!;
  assert.equal(moved.title, 'Renamed');
  assert.equal(moved.noteId, 2);
  assert.equal(moved.start, '2026-12-17T10:00:00.000Z');
  assert.equal(moved.updatedAt, LATER);
  fails(() => m.updateMeeting(data, box.id, { title: '' }, LATER), 400);
  fails(() => m.updateMeeting(data, box.id, { end: '2026-12-17T09:00:00Z' }, LATER), 400);
  fails(() => m.updateMeeting(data, 42, { title: 'x' }, LATER), 404);

  const ext = m.createMeeting(data, { ...external, noteId: 1 }, AT);
  fails(() => m.updateMeeting(data, ext.id, { start: '2026-12-17T12:00:00Z' }, LATER), 400);
});

test('an external record left empty is removed; a local one stays', () => {
  const data = fixture();
  const ext = m.createMeeting(data, { ...external, title: 'Synthetic' }, AT);
  assert.equal(m.updateMeeting(data, ext.id, { noteId: 1 }, LATER)?.noteId, 1);
  assert.equal(m.updateMeeting(data, ext.id, { title: '' }, LATER)?.title, null); // the note link keeps it
  assert.equal(m.updateMeeting(data, ext.id, { noteId: null }, LATER), null);
  assert.equal(data.meetings.length, 0);

  const box = m.createMeeting(data, { ...local, noteId: 1 }, AT);
  assert.equal(m.updateMeeting(data, box.id, { noteId: null }, LATER)?.noteId, null);
  assert.equal(data.meetings.length, 1);
});

test('deleting a note unlinks its meetings and drops empty external records', () => {
  const data = fixture();
  m.createMeeting(data, { ...local, noteId: 1 }, AT);
  m.createMeeting(data, { ...external, noteId: 1 }, AT);
  m.createMeeting(data, { ...external, externalId: 'titled', title: 'Kept', noteId: 1 }, AT);
  m.createMeeting(data, { ...external, externalId: 'other', noteId: 2 }, AT);
  m.detachDeletedNote(data, 1, LATER);
  assert.deepEqual(data.meetings.map(x => [x.kind, x.externalId, x.noteId]), [
    ['local', null, null], ['external', 'titled', null], ['external', 'other', 2],
  ]);
});

test('list is sorted by start; delete reports a missing meeting', () => {
  const data = fixture();
  const late = m.createMeeting(data, { ...local, start: '2026-12-18T09:00:00Z', end: '2026-12-18T10:00:00Z' }, AT);
  const early = m.createMeeting(data, local, AT);
  assert.deepEqual(m.listMeetings(data).map(x => x.id), [early.id, late.id]);
  m.deleteMeeting(data, late.id);
  fails(() => m.deleteMeeting(data, late.id), 404);
  assert.deepEqual(data.meetings.map(x => x.id), [early.id]);
});

test('backfill adds the collection to older databases', () => {
  const raw: Partial<m.MeetingData> = {};
  m.backfillMeetingData(raw);
  assert.deepEqual(raw, { meetings: [], _meetingSeq: 0 });
});
