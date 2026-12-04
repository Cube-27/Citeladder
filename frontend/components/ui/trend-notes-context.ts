import { createContext } from 'react';

import type { TrendEvent } from '@/components/ui/series-data';

export const TrendNotesContext = createContext<readonly TrendEvent[]>([]);
