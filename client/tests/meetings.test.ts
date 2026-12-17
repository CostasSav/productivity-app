import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MEETINGS_FEED, externalMeetingInput, localDateTime, meetingTitle, meetingToEvent, meetingsForNote, mergeMeetings, needsTitle, nextHalfHour,
} from '../src/utils/meetings';
import type { CalendarEvent, Meeting } from '../src/types';

// Synthetic data only; times as seen from a browser in France.
process.env.TZ = 'Europe/Paris';

const AT = '2026-12-16T10:00:00.000Z';
const ev = (id: string, title: string, start = '2026-12-17T08:00:00.000Z', end = '2026-12-17T09:00:00.000Z'): CalendarEvent =>
  ({ id, feedId: 'work', title, start, end, allDay: false });
const meeting = (fields: Partial<Meeting>): Meeting => ({
  id: 1, kind: 'external', externalId: 'a', feedId: 'work', title: null, sourceTitle: 'Busy',
  start: '2026-12-17T08:00:00.000Z', end: '2026-12-17T09:00:00.000Z', allDay: false, noteId: null, createdAt: AT, updatedAt: AT, ...fields,
});

test('merge: custom title replaces the feed title, the feed title is kept as source', () => {
  const m = meeting({ title: 'Synthetic 1:1', noteId: 3 });
  const [renamed, untouched] = mergeMeetings([ev('a', 'Busy'), ev('b', 'Standup')], [m]);
  assert.equal(renamed.title, 'Synthetic 1:1');
  assert.equal(renamed.sourceTitle, 'Busy');
  assert.equal(renamed.meeting, m);
  assert.deepEqual(untouched, ev('b', 'Standup'));
});

test('merge: a note link alone keeps the feed title; local boxes join on the Meetings calendar', () => {
  const linked = meeting({ noteId: 3 });
  const box = meeting({ id: 2, kind: 'local', externalId: null, feedId: null, title: 'Synthetic box', sourceTitle: null });
  const gone = meeting({ id: 3, externalId: 'no-longer-in-feed', noteId: 3 });
  const merged = mergeMeetings([ev('a', 'Planning')], [linked, box, gone]);
  assert.equal(merged.length, 2); // the feed is the truth for external events
  assert.equal(merged[0].title, 'Planning');
  assert.equal(merged[0].sourceTitle, undefined);
  assert.equal(merged[0].meeting?.noteId, 3);
  assert.deepEqual({ id: merged[1].id, feedId: merged[1].feedId, title: merged[1].title }, { id: 'meeting-2', feedId: MEETINGS_FEED.id, title: 'Synthetic box' });
});

test('hidden titles are detected until named', () => {
  assert.equal(needsTitle(ev('a', 'Busy')), true);
  assert.equal(needsTitle(ev('a', ' occupé ')), true);
  assert.equal(needsTitle(ev('a', 'Busy with budget')), false);
  assert.equal(needsTitle({ ...ev('a', 'Busy'), meeting: meeting({ title: 'Named' }) }), false);
  assert.equal(meetingTitle({ title: null, sourceTitle: null }), 'Busy');
});

test('external input snapshots the original title and the times', () => {
  const merged = mergeMeetings([ev('a', 'Busy')], [meeting({ title: 'Old name' })])[0];
  assert.deepEqual(externalMeetingInput(merged, { title: 'New name' }), {
    kind: 'external', externalId: 'a', feedId: 'work', sourceTitle: 'Busy',
    start: '2026-12-17T08:00:00.000Z', end: '2026-12-17T09:00:00.000Z', allDay: false, title: 'New name',
  });
});

test('snapshot events, note order and local time helpers', () => {
  const ext = meetingToEvent(meeting({ title: 'Named', noteId: 1 }));
  assert.equal(ext.id, 'a');
  assert.equal(ext.title, 'Named');
  const list = [meeting({ id: 1, noteId: 1, start: '2026-12-01T08:00:00.000Z' }), meeting({ id: 2, noteId: 1, start: '2026-12-10T08:00:00.000Z' }), meeting({ id: 3, noteId: 2 })];
  assert.deepEqual(meetingsForNote(list, 1).map(m => m.id), [2, 1]);
  assert.equal(localDateTime('2026-12-17', '09:30'), '2026-12-17T08:30:00.000Z');
  assert.equal(localDateTime('2026-07-01', '09:30'), '2026-07-01T07:30:00.000Z'); // summer time
  assert.equal(nextHalfHour(new Date(2026, 11, 17, 9, 10)).getMinutes(), 30);
  const rounded = nextHalfHour(new Date(2026, 11, 17, 9, 45));
  assert.deepEqual([rounded.getHours(), rounded.getMinutes()], [10, 0]);
});
