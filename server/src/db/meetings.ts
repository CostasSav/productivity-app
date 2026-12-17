import type { Meeting, MeetingKind } from '../types';

// Meetings are time boxes that can be attached to a note, so a note records where
// things were said. Two kinds share one list:
//  - 'local': a time box created in the app (from a note), shown on the calendar;
//  - 'external': app-side data for one occurrence of a read-only feed event: a
//    custom title (feeds published as "busy only" show every event as "Busy") and/or
//    a note link. The feed is never modified; times and title are snapshotted so the
//    note can still show the meeting when the feed no longer serves it.
// An external record with neither a custom title nor a note carries nothing and is removed.

export class MeetingError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export interface MeetingData {
  notes: { id: number }[];
  meetings: Meeting[];
  _meetingSeq: number;
}

const MAX_TITLE = 200;
const MAX_DURATION_MS = 14 * 86400000;
const KINDS: MeetingKind[] = ['local', 'external'];
const EXTERNAL_ID = /^[A-Za-z0-9_-]{1,64}$/;
const FEED_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const bad = (message: string): never => { throw new MeetingError(400, message); };
const missing = (what: string): never => { throw new MeetingError(404, `${what} not found`); };

function text(value: unknown, field: string, { required }: { required: boolean }): string | null {
  if (value === null || value === undefined) return required ? bad(`${field} is required`) : null;
  if (typeof value !== 'string') return bad(`${field} must be a string`);
  const trimmed = value.trim();
  if (!trimmed) return required ? bad(`${field} is required`) : null;
  if (trimmed.length > MAX_TITLE) bad(`${field} must be at most ${MAX_TITLE} characters`);
  return trimmed;
}

function instant(value: unknown, field: string): string {
  if (typeof value !== 'string') return bad(`${field} must be an ISO date-time`);
  const time = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(time)) bad(`${field} must be an ISO date-time`);
  return new Date(time).toISOString();
}

function interval(start: unknown, end: unknown): { start: string; end: string } {
  const s = instant(start, 'start'), e = instant(end, 'end');
  const length = Date.parse(e) - Date.parse(s);
  if (length <= 0) bad('end must be after start');
  if (length > MAX_DURATION_MS) bad('a meeting must not exceed 14 days');
  return { start: s, end: e };
}

function noteRef(data: MeetingData, value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return bad('noteId must be a note id or null');
  if (!data.notes.some(n => n.id === value)) missing('Note');
  return value;
}

function find(data: MeetingData, id: number): Meeting {
  return data.meetings.find(m => m.id === id) ?? missing('Meeting');
}

/** The title shown everywhere: custom title first, then the feed's. */
export function displayTitle(meeting: Pick<Meeting, 'title' | 'sourceTitle'>): string {
  return meeting.title ?? meeting.sourceTitle ?? 'Busy';
}

const isEmpty = (m: Meeting) => m.kind === 'external' && m.title === null && m.noteId === null;

export function backfillMeetingData(raw: Partial<MeetingData>): void {
  if (!Array.isArray(raw.meetings)) raw.meetings = [];
  if (raw._meetingSeq === undefined) raw._meetingSeq = 0;
}

export function listMeetings(data: MeetingData): Meeting[] {
  return [...data.meetings].sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id);
}

/**
 * Local: { kind:'local', title, start, end, allDay?, noteId? }.
 * External: { kind:'external', externalId, feedId, sourceTitle, start, end, allDay?, title?, noteId? };
 * an existing record for the same occurrence is updated instead (one record per occurrence).
 */
export function createMeeting(data: MeetingData, body: Record<string, unknown>, at: string): Meeting {
  const kind = body.kind as MeetingKind;
  if (!KINDS.includes(kind)) bad(`kind must be one of ${KINDS.join(', ')}`);
  const { start, end } = interval(body.start, body.end);
  if (body.allDay !== undefined && typeof body.allDay !== 'boolean') bad('allDay must be a boolean');
  const allDay = body.allDay === true;
  const noteId = noteRef(data, body.noteId);

  if (kind === 'local') {
    const title = text(body.title, 'title', { required: true })!;
    data._meetingSeq += 1;
    const meeting: Meeting = {
      id: data._meetingSeq, kind, externalId: null, feedId: null, title, sourceTitle: null,
      start, end, allDay, noteId, createdAt: at, updatedAt: at,
    };
    data.meetings.push(meeting);
    return meeting;
  }

  if (typeof body.externalId !== 'string' || !EXTERNAL_ID.test(body.externalId)) bad('externalId is invalid');
  if (typeof body.feedId !== 'string' || body.feedId.length > 32 || !FEED_ID.test(body.feedId)) bad('feedId is invalid');
  const externalId = body.externalId as string, feedId = body.feedId as string;
  const sourceTitle = text(body.sourceTitle, 'sourceTitle', { required: false });
  const title = text(body.title, 'title', { required: false });

  const existing = data.meetings.find(m => m.kind === 'external' && m.externalId === externalId);
  if (existing) {
    Object.assign(existing, {
      feedId, sourceTitle, start, end, allDay, updatedAt: at,
      ...(body.title !== undefined && { title }),
      ...(body.noteId !== undefined && { noteId }),
    });
    if (isEmpty(existing)) bad('an external meeting needs a title or a note');
    return existing;
  }
  if (title === null && noteId === null) bad('an external meeting needs a title or a note');
  data._meetingSeq += 1;
  const meeting: Meeting = {
    id: data._meetingSeq, kind: 'external', externalId, feedId, title, sourceTitle,
    start, end, allDay, noteId, createdAt: at, updatedAt: at,
  };
  data.meetings.push(meeting);
  return meeting;
}

/**
 * { title?, noteId?, start?, end?, allDay? }. Times only change for local meetings.
 * Returns null when an external record is left empty and therefore removed.
 */
export function updateMeeting(data: MeetingData, id: number, body: Record<string, unknown>, at: string): Meeting | null {
  const meeting = find(data, id);
  const next: Meeting = { ...meeting };
  if (body.title !== undefined) next.title = text(body.title, 'title', { required: meeting.kind === 'local' });
  if (body.noteId !== undefined) next.noteId = noteRef(data, body.noteId);
  if (body.start !== undefined || body.end !== undefined || body.allDay !== undefined) {
    if (meeting.kind !== 'local') bad('the times of a calendar event cannot be changed');
    Object.assign(next, interval(body.start ?? meeting.start, body.end ?? meeting.end));
    if (body.allDay !== undefined) {
      if (typeof body.allDay !== 'boolean') bad('allDay must be a boolean');
      next.allDay = body.allDay as boolean;
    }
  }
  next.updatedAt = at;
  if (isEmpty(next)) {
    data.meetings = data.meetings.filter(m => m.id !== id);
    return null;
  }
  Object.assign(meeting, next);
  return meeting;
}

export function deleteMeeting(data: MeetingData, id: number): void {
  find(data, id);
  data.meetings = data.meetings.filter(m => m.id !== id);
}

/** A deleted note keeps its meetings on the calendar, unlinked. */
export function detachDeletedNote(data: MeetingData, noteId: number, at: string): void {
  for (const m of data.meetings) if (m.noteId === noteId) { m.noteId = null; m.updatedAt = at; }
  data.meetings = data.meetings.filter(m => !isEmpty(m));
}
