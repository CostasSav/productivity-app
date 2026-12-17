import { useMemo, useState } from 'react';
import type { CalendarEvent, Meeting } from '../../types';
import { Modal } from '../ui/Modal';
import { useCalendarEvents } from '../../hooks/useCalendar';
import { useCreateMeeting, useMeetings, useUpdateMeeting } from '../../hooks/useMeetings';
import { useNotes } from '../../hooks/useNotes';
import { useSaveEventMeeting } from '../calendar/EventMeetingPanel';
import { eventInterval, formatEventRange } from '../../utils/calendarLayout';
import { localTodayStr, offsetDay, parseDateKey } from '../../utils/date';
import {
  MEETINGS_FEED, localDateTime, meetingToEvent, meetingTitle, meetingsForNote, needsTitle, nextHalfHour, timeOf,
} from '../../utils/meetings';

// The meetings a note was taken in: feed events (optionally renamed) or time boxes created here.

const inputCls = 'border rounded px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-teal-500';
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Could not save');

function formatMeetingDate(meeting: Meeting): string {
  const event = meetingToEvent(meeting);
  const [start] = eventInterval(event);
  const day = new Date(start).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: new Date(start).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  return `${day} · ${formatEventRange(event)}`;
}

function MeetingRow({ meeting }: { meeting: Meeting }) {
  const update = useUpdateMeeting();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(meeting.title ?? '');
  const [error, setError] = useState<string | null>(null);
  const isLocal = meeting.kind === 'local';
  const untitled = !meeting.title && needsTitle({ title: meetingTitle(meeting) });

  const save = async (data: Partial<Pick<Meeting, 'title' | 'noteId'>>) => {
    setError(null);
    try { await update.mutateAsync({ id: meeting.id, data }); return true; } catch (e) { setError(errorText(e)); return false; }
  };
  const saveTitle = async () => {
    const next = title.trim();
    if (isLocal && !next) { setError('A time box needs a title'); return; }
    if (next !== (meeting.title ?? '') && !(await save({ title: next || null }))) return;
    setEditing(false);
  };

  return (
    <li className="group flex items-center gap-2 pl-2 pr-1 py-1 rounded-md bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700/60">
      <span className="w-1 self-stretch rounded-full flex-shrink-0" style={{ backgroundColor: isLocal ? MEETINGS_FEED.color : '#6b7280' }}
        title={isLocal ? 'Time box created in the app' : 'From an external calendar'} aria-hidden />
      <div className="flex-1 min-w-0">
        {editing ? (
          <form onSubmit={e => { e.preventDefault(); saveTitle(); }} className="flex items-center gap-1">
            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
              onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); setTitle(meeting.title ?? ''); } }}
              placeholder={meeting.sourceTitle ?? 'Title'} aria-label="Meeting title" className={`${inputCls} !py-0.5 !text-xs flex-1 min-w-0`} />
            <button type="submit" disabled={update.isPending} className="text-xs px-2 py-0.5 rounded bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer">Save</button>
          </form>
        ) : (
          <button onClick={() => setEditing(true)} title="Rename"
            className={`block max-w-full truncate text-left text-xs font-medium cursor-pointer hover:underline ${untitled ? 'italic text-amber-600 dark:text-amber-400' : 'text-gray-800 dark:text-gray-100'}`}>
            {meetingTitle(meeting)}{untitled && ' · add a title'}
          </button>
        )}
        <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
          {formatMeetingDate(meeting)}
          {meeting.title && meeting.sourceTitle && meeting.sourceTitle !== meeting.title && <span className="opacity-70"> · calendar: {meeting.sourceTitle}</span>}
        </p>
        {error && <p role="alert" className="text-[11px] text-red-500">{error}</p>}
      </div>
      <button onClick={() => save({ noteId: null })} disabled={update.isPending} aria-label={`Unlink ${meetingTitle(meeting)}`}
        title={isLocal ? 'Unlink (the time box stays on the calendar)' : 'Unlink'}
        className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-red-500 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer disabled:opacity-30">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </li>
  );
}

export function NoteMeetings({ noteId, noteTitle }: { noteId: number; noteTitle: string }) {
  const { meetings } = useMeetings();
  const linked = useMemo(() => meetingsForNote(meetings, noteId), [meetings, noteId]);
  const [linking, setLinking] = useState(false);

  return (
    <div className="px-6 pb-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Meetings</span>
        <button onClick={() => setLinking(true)}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 dark:text-teal-300 dark:bg-teal-900/30 dark:hover:bg-teal-900/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
          Link meeting
        </button>
      </div>
      {linked.length > 0 && (
        <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {linked.map(m => <MeetingRow key={m.id} meeting={m} />)}
        </ul>
      )}
      {linking && <LinkMeetingModal noteId={noteId} noteTitle={noteTitle} onClose={() => setLinking(false)} />}
    </div>
  );
}

// ── Link dialog ───────────────────────────────────────────────────────────────

type Tab = 'calendar' | 'new';

function LinkMeetingModal({ noteId, noteTitle, onClose }: { noteId: number; noteTitle: string; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('calendar');
  const tabCls = (t: Tab) => `px-3 py-1.5 text-sm rounded-md cursor-pointer ${tab === t
    ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-gray-100 shadow-sm font-medium'
    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`;
  return (
    <Modal title="Link a meeting" onClose={onClose}>
      <div role="tablist" className="inline-flex gap-1 p-1 mb-4 rounded-lg bg-gray-100 dark:bg-zinc-800">
        <button role="tab" aria-selected={tab === 'calendar'} onClick={() => setTab('calendar')} className={tabCls('calendar')}>From calendar</button>
        <button role="tab" aria-selected={tab === 'new'} onClick={() => setTab('new')} className={tabCls('new')}>New time box</button>
      </div>
      {tab === 'calendar'
        ? <PickFromCalendar noteId={noteId} onDone={onClose} onCreateInstead={() => setTab('new')} />
        : <CreateTimeBox noteId={noteId} noteTitle={noteTitle} onDone={onClose} />}
    </Modal>
  );
}

function PickFromCalendar({ noteId, onDone, onCreateInstead }: { noteId: number; onDone: () => void; onCreateInstead: () => void }) {
  const [day, setDay] = useState(localTodayStr);
  const calendar = useCalendarEvents({ first: day, last: day });
  const { notes } = useNotes();
  const { save, pending } = useSaveEventMeeting();
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const feeds = useMemo(() => Object.fromEntries(calendar.feeds.map(f => [f.id, f])), [calendar.feeds]);
  const events = useMemo(() => [...calendar.events].sort((a, b) =>
    Number(b.allDay) - Number(a.allDay) || eventInterval(a)[0] - eventInterval(b)[0]), [calendar.events]);

  const choose = (event: CalendarEvent) => { setSelected(event); setTitle(event.meeting?.title ?? ''); setError(null); };
  const changeDay = (next: string) => { if (next) { setDay(next); setSelected(null); } };
  const selectedNeedsTitle = selected ? needsTitle(selected) : false;

  const link = async () => {
    if (!selected) return;
    setError(null);
    const next = title.trim();
    const fields: { noteId: number; title?: string | null } = { noteId };
    // Only send a title when it changes (a local time box keeps its own unless renamed here).
    if (next !== (selected.meeting?.title ?? '') && (next || selected.meeting?.kind !== 'local')) fields.title = next || null;
    try { await save(selected, fields); onDone(); } catch (e) { setError(errorText(e)); }
  };

  const navBtn = 'w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-500 cursor-pointer';
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1">
        <button onClick={() => changeDay(offsetDay(day, -1))} aria-label="Previous day" className={navBtn}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
        </button>
        <input type="date" value={day} onChange={e => changeDay(e.target.value)} aria-label="Day" className={inputCls} />
        <button onClick={() => changeDay(offsetDay(day, 1))} aria-label="Next day" className={navBtn}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
        </button>
        <span className="ml-1 text-sm text-gray-500 dark:text-gray-400 truncate">
          {parseDateKey(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </span>
      </div>

      {calendar.isLoading ? (
        <p className="text-sm text-gray-400 py-6 text-center">Loading…</p>
      ) : events.length === 0 ? (
        <div className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">
          No meetings this day.{' '}
          <button onClick={onCreateInstead} className="text-teal-600 dark:text-teal-400 hover:underline cursor-pointer">Create a time box</button>
        </div>
      ) : (
        <ul role="listbox" aria-label="Meetings" className="max-h-72 overflow-y-auto rounded-lg border border-gray-200 dark:border-zinc-700 divide-y divide-gray-100 dark:divide-zinc-800">
          {events.map(event => {
            const linkedHere = event.meeting?.noteId === noteId;
            const otherNote = event.meeting?.noteId != null && !linkedHere ? notes.find(n => n.id === event.meeting!.noteId) : undefined;
            const isSelected = selected?.id === event.id;
            return (
              <li key={event.id} role="option" aria-selected={isSelected}>
                <button onClick={() => choose(event)} disabled={linkedHere}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-left cursor-pointer disabled:cursor-default disabled:opacity-60
                    ${isSelected ? 'bg-teal-50 dark:bg-teal-900/30' : 'hover:bg-gray-50 dark:hover:bg-zinc-800/60'}`}>
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: feeds[event.feedId]?.color ?? '#6b7280' }} aria-hidden />
                  <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400 w-[88px] flex-shrink-0">{formatEventRange(event)}</span>
                  <span className="flex-1 min-w-0">
                    <span className={`block text-sm truncate ${needsTitle(event) ? 'italic text-gray-500 dark:text-gray-400' : 'text-gray-800 dark:text-gray-100'}`}>{event.title}</span>
                    {(linkedHere || otherNote) && (
                      <span className="block text-[11px] text-gray-400 dark:text-gray-500 truncate">
                        {linkedHere ? 'Already linked to this note' : `Linked to “${otherNote!.title}” · linking moves it here`}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-gray-400 dark:text-gray-500 flex-shrink-0">{feeds[event.feedId]?.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <div className="space-y-1">
          <label htmlFor="meeting-title" className="block text-xs font-medium text-gray-600 dark:text-gray-300">
            {selectedNeedsTitle ? 'This calendar hides the title. Give it one (optional):' : 'Title (optional, replaces the calendar title in the app)'}
          </label>
          <input id="meeting-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
            autoFocus={selectedNeedsTitle} placeholder={selected.sourceTitle ?? selected.title} className={`${inputCls} w-full`} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onDone} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 cursor-pointer">Cancel</button>
        <button onClick={link} disabled={!selected || pending}
          className="px-4 py-2 text-sm bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50 cursor-pointer">
          {pending ? 'Linking…' : 'Link to note'}
        </button>
      </div>
    </div>
  );
}

function CreateTimeBox({ noteId, noteTitle, onDone }: { noteId: number; noteTitle: string; onDone: () => void }) {
  const create = useCreateMeeting();
  const [defaults] = useState(() => {
    const start = nextHalfHour();
    return { start, end: new Date(start.getTime() + 3600000) };
  });
  const [title, setTitle] = useState(noteTitle === 'New Note' ? '' : noteTitle);
  const [day, setDay] = useState(() => localTodayStr(defaults.start));
  const [startTime, setStartTime] = useState(timeOf(defaults.start));
  const [endTime, setEndTime] = useState(timeOf(defaults.end));
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) { setError('Give the meeting a title'); return; }
    if (!day || !startTime || !endTime) { setError('Choose a day and times'); return; }
    // An end time before the start means the meeting ends after midnight.
    const endDay = endTime <= startTime ? offsetDay(day, 1) : day;
    try {
      await create.mutateAsync({ kind: 'local', title: title.trim(), start: localDateTime(day, startTime), end: localDateTime(endDay, endTime), noteId });
      onDone();
    } catch (err) { setError(errorText(err)); }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-xs text-gray-500 dark:text-gray-400">Adds a time box to your calendar (Meetings) and links it to this note.</p>
      <div>
        <label htmlFor="box-title" className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Title</label>
        <input id="box-title" autoFocus value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Weekly sync with the team" className={`${inputCls} w-full`} />
      </div>
      <div className="flex flex-wrap gap-3">
        <div>
          <label htmlFor="box-day" className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Day</label>
          <input id="box-day" type="date" value={day} onChange={e => setDay(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="box-start" className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Start</label>
          <input id="box-start" type="time" step={300} value={startTime} onChange={e => setStartTime(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label htmlFor="box-end" className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">End</label>
          <input id="box-end" type="time" step={300} value={endTime} onChange={e => setEndTime(e.target.value)} className={inputCls} />
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onDone} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 cursor-pointer">Cancel</button>
        <button type="submit" disabled={create.isPending} className="px-4 py-2 text-sm bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50 cursor-pointer">
          {create.isPending ? 'Creating…' : 'Create & link'}
        </button>
      </div>
    </form>
  );
}
