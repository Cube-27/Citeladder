import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import type { ProjectNote } from '@citeladder/contracts/project-notes';
import type { TrendEvent } from '@/components/ui/series-data';
import { TrendNotesContext } from '@/components/ui/trend-notes-context';
import { projectNoteQueries } from '@/lib/api/project-notes';
import { formatShortDate } from '@/lib/format';
import { isoDayTimestamp } from '@/lib/iso-day';
import { useProjectScope } from '@/lib/project/active-project-scope';

const NO_NOTES: readonly TrendEvent[] = [];

export function noteEvents(notes: readonly ProjectNote[]): TrendEvent[] {
  return notes.map((note) => ({
    key: `note:${note.id}`,
    timestamp: isoDayTimestamp(note.noted_on),
    kind: 'note',
    label: `${formatShortDate(note.noted_on)} · Note: ${note.text}`,
  }));
}

const selectEvents = (list: Readonly<{ items: readonly ProjectNote[] }>) => noteEvents(list.items);

export function TrendNotesProvider({ children }: Readonly<{ children: ReactNode }>) {
  const scope = useProjectScope();
  const notes = useQuery({ ...projectNoteQueries.list(scope), select: selectEvents });
  return <TrendNotesContext value={notes.data ?? NO_NOTES}>{children}</TrendNotesContext>;
}
