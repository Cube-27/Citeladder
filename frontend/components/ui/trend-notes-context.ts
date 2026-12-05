import { createContext, useContext } from 'react';

import type { TrendEvent } from '@/components/ui/series-data';

const NO_NOTES: readonly TrendEvent[] = [];

const useNoNotes = () => NO_NOTES;

export const TrendNotesContext = createContext<() => readonly TrendEvent[]>(useNoNotes);

export function useTrendNotes(): readonly TrendEvent[] {
  const useNotes = useContext(TrendNotesContext);
  return useNotes();
}
