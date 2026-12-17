// Pure logic for meetings (time boxes linked to notes): no React, no DOM.
import type { CalendarEvent, CalendarFeedInfo, Meeting, MeetingCreate } from '../types';

/** Pseudo-calendar for time boxes created in the app. '@' cannot occur in a feed id. */
export const MEETINGS_FEED: CalendarFeedInfo = { id: '@meetings', label: 'Meetings', color: '#0d9488', lastSuccessAt: null, status: 'ok' };

/** Titles that calendars publish when the real title is hidden ("busy only" sharing). */
const HIDDEN_TITLE = /^(busy|occupé|occupe|tentative|provisoire|blocked|bloqué)$/i;

export function meetingTitle(meeting: Pick<Meeting, 'title' | 'sourceTitle'>): string {
  return meeting.title ?? meeting.sourceTitle ?? 'Busy';
}

/** An event whose title says nothing (e.g. "Busy") and that has not been named in the app. */
export function needsTitle(event: Pick<CalendarEvent, 'title' | 'meeting'>): boolean {
  return !event.meeting?.title && HIDDEN_TITLE.test(event.title.trim());
}

/** A meeting as a calendar event: local boxes on the Meetings pseudo-calendar, external ones from their snapshot. */
export function meetingToEvent(meeting: Meeting): CalendarEvent {
  const base = { start: meeting.start, end: meeting.end, allDay: meeting.allDay, meeting };
  if (meeting.kind === 'local') return { ...base, id: `meeting-${meeting.id}`, feedId: MEETINGS_FEED.id, title: meetingTitle(meeting) };
  return { ...base, id: meeting.externalId!, feedId: meeting.feedId!, title: meetingTitle(meeting), ...(meeting.title && meeting.sourceTitle ? { sourceTitle: meeting.sourceTitle } : {}) };
}

/**
 * Feed events with their app data (custom title, note link) applied, plus the app's own time boxes.
 * The feed stays the truth for external times: a record whose event the feed no longer serves is not shown.
 */
export function mergeMeetings(events: CalendarEvent[], meetings: Meeting[]): CalendarEvent[] {
  const byExternal = new Map(meetings.filter(m => m.kind === 'external').map(m => [m.externalId, m]));
  const merged = events.map(event => {
    const meeting = byExternal.get(event.id);
    if (!meeting) return event;
    return { ...event, title: meeting.title ?? event.title, ...(meeting.title ? { sourceTitle: event.title } : {}), meeting };
  });
  return [...merged, ...meetings.filter(m => m.kind === 'local').map(meetingToEvent)];
}

/** Body that links/renames a feed event; the server keeps one record per occurrence. */
export function externalMeetingInput(event: CalendarEvent, fields: { title?: string | null; noteId?: number | null }): MeetingCreate {
  return {
    kind: 'external', externalId: event.id, feedId: event.feedId, sourceTitle: event.sourceTitle ?? event.title,
    start: event.start, end: event.end, allDay: event.allDay, ...fields,
  };
}

/** Local date (YYYY-MM-DD) and time (HH:MM) to a UTC ISO string. */
export function localDateTime(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

/** "HH:MM" of a Date, local time. */
export function timeOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Next half hour from now, as the default start of a new meeting. */
export function nextHalfHour(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d;
}

/** A note's meetings, most recent first. */
export function meetingsForNote(meetings: Meeting[], noteId: number): Meeting[] {
  return meetings.filter(m => m.noteId === noteId).sort((a, b) => b.start.localeCompare(a.start));
}
