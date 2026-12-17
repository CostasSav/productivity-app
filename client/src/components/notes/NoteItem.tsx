import type { Meeting, NoteListItem, Section } from '../../types';
import { meetingTitle } from '../../utils/meetings';

interface NoteItemProps {
  note: NoteListItem;
  section: Section | null;
  selected: boolean;
  /** The note's most recent meeting, if any. */
  meeting?: Meeting;
  meetingCount?: number;
  onClick: () => void;
  onDelete: (id: number) => void;
}

export function NoteItem({ note, section, selected, meeting, meetingCount = 0, onClick, onDelete }: NoteItemProps) {
  const date = new Date(note.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  let summaryPreview = '';
  if (note.summary) {
    try {
      const parsed = JSON.parse(note.summary);
      summaryPreview = parsed.summary ?? '';
    } catch {
      summaryPreview = '';
    }
  }

  return (
    <div
      onClick={onClick}
      className={`group flex items-start justify-between p-3 rounded cursor-pointer transition-colors
        ${selected
          ? 'bg-teal-50 border border-teal-200 dark:bg-teal-900/20 dark:border-teal-700'
          : 'hover:bg-gray-50 border border-transparent dark:hover:bg-gray-700/50'}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`font-medium text-sm truncate ${selected ? 'text-teal-700 dark:text-teal-400' : 'text-gray-800 dark:text-gray-100'}`}>{note.title}</p>
          <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">{date}</span>
        </div>
        {section && (
          <span className="inline-flex items-center gap-1 text-xs mt-0.5" style={{ color: section.color }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: section.color }} />
            {section.name}
          </span>
        )}
        {meeting && (
          <p className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mt-0.5 min-w-0" title={`Meeting: ${meetingTitle(meeting)}`}>
            <svg className="w-3 h-3 flex-shrink-0 text-teal-600 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" /></svg>
            <span className="truncate">
              {new Date(meeting.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {meetingTitle(meeting)}
            </span>
            {meetingCount > 1 && <span className="flex-shrink-0 text-gray-400">+{meetingCount - 1}</span>}
          </p>
        )}
        {summaryPreview ? (
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{summaryPreview}</p>
        ) : (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 italic">No summary</p>
        )}
      </div>
      <button
        onClick={e => { e.stopPropagation(); onDelete(note.id); }}
        aria-label="Delete note"
        className="ml-1 flex items-center justify-center w-10 h-10 rounded-lg text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all flex-shrink-0 active:scale-95 cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
    </div>
  );
}

