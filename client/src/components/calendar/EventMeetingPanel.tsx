import { useState } from 'react';
import type { CalendarEvent, MeetingUpdate } from '../../types';
import { useNotes } from '../../hooks/useNotes';
import { useCreateMeeting, useDeleteMeeting, useUpdateMeeting } from '../../hooks/useMeetings';
import { externalMeetingInput, needsTitle } from '../../utils/meetings';

/**
 * App-side data for one calendar event, inside its popover: a title for events whose
 * calendar hides it ("Busy"), the note it is linked to, and deletion of app time boxes.
 */
export function useSaveEventMeeting() {
  const create = useCreateMeeting();
  const update = useUpdateMeeting();
  const save = async (event: CalendarEvent, fields: Pick<MeetingUpdate, 'title' | 'noteId'>) => {
    if (event.meeting) await update.mutateAsync({ id: event.meeting.id, data: fields });
    else await create.mutateAsync(externalMeetingInput(event, fields));
  };
  return { save, pending: create.isPending || update.isPending };
}

const inputCls = 'w-full text-xs border rounded px-2 py-1 bg-white dark:bg-zinc-900 border-gray-300 dark:border-zinc-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-teal-500';
const linkBtn = 'text-xs text-teal-600 dark:text-teal-400 hover:underline cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded';

export function EventMeetingPanel({ event, onOpenNote, onDeleted }: {
  event: CalendarEvent;
  onOpenNote?: (noteId: number) => void;
  onDeleted: () => void;
}) {
  const { notes, createNote } = useNotes();
  const { save, pending } = useSaveEventMeeting();
  const remove = useDeleteMeeting();
  const meeting = event.meeting;
  const isLocal = meeting?.kind === 'local';
  const untitled = needsTitle(event);
  const [editing, setEditing] = useState(untitled);
  const [title, setTitle] = useState(meeting?.title ?? '');
  const [error, setError] = useState<string | null>(null);
  const linkedNote = meeting?.noteId != null ? notes.find(n => n.id === meeting.noteId) : undefined;

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not save'); }
  };

  const saveTitle = () => run(async () => {
    const next = title.trim();
    if (isLocal && !next) { setError('A time box needs a title'); return; }
    if ((meeting?.title ?? '') !== next) await save(event, { title: next || null });
    setEditing(false);
  });

  const createLinkedNote = () => run(async () => {
    const note = await createNote({ title: event.title, content: '', section_id: null });
    await save(event, { noteId: note.id });
    onOpenNote?.(note.id);
  });

  return (
    <div className="mt-2 pt-2 border-t border-gray-100 dark:border-zinc-800 space-y-2">
      {/* Title */}
      {editing ? (
        <form onSubmit={e => { e.preventDefault(); saveTitle(); }} className="space-y-1">
          <label className="block text-[11px] font-medium text-gray-500 dark:text-gray-400">
            {untitled ? 'This calendar hides the title. Name it:' : 'Title'}
          </label>
          <input autoFocus={!untitled} value={title} onChange={e => setTitle(e.target.value)} maxLength={200}
            placeholder={event.sourceTitle ?? event.title} className={inputCls} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="text-xs px-2 py-0.5 rounded bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer">Save</button>
            {!untitled && <button type="button" onClick={() => { setEditing(false); setTitle(meeting?.title ?? ''); }} className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 cursor-pointer">Cancel</button>}
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <button onClick={() => setEditing(true)} className={linkBtn}>Rename</button>
          {event.sourceTitle && !isLocal && (
            <span className="text-[11px] text-gray-400 dark:text-gray-500 truncate" title="Title in the calendar">Calendar: {event.sourceTitle}</span>
          )}
        </div>
      )}

      {/* Note link */}
      <div>
        <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 mb-1">Note</p>
        {linkedNote ? (
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            {onOpenNote ? (
              <button onClick={() => onOpenNote(linkedNote.id)} className={`${linkBtn} truncate text-left flex-1 min-w-0`}>{linkedNote.title}</button>
            ) : <span className="text-xs text-gray-700 dark:text-gray-200 truncate flex-1 min-w-0">{linkedNote.title}</span>}
            <button onClick={() => run(() => save(event, { noteId: null }))} disabled={pending} aria-label="Unlink note"
              className="text-[11px] text-gray-400 hover:text-red-500 cursor-pointer disabled:opacity-50">Unlink</button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <select value="" disabled={pending} aria-label="Link to a note"
              onChange={e => { const id = Number(e.target.value); if (id) run(() => save(event, { noteId: id })); }}
              className={inputCls}>
              <option value="">Link to a note…</option>
              {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
            </select>
            <button onClick={createLinkedNote} disabled={pending} className={linkBtn}>+ New note for this meeting</button>
          </div>
        )}
      </div>

      {isLocal && meeting && (
        <button onClick={() => run(async () => { await remove.mutateAsync(meeting.id); onDeleted(); })} disabled={remove.isPending}
          className="text-xs text-red-500 hover:text-red-600 hover:underline cursor-pointer disabled:opacity-50">
          Delete time box
        </button>
      )}
      {error && <p role="alert" className="text-[11px] text-red-500">{error}</p>}
    </div>
  );
}
