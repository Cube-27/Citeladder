import { Children, type ReactNode } from 'react';

import { pageNumberControls, useResizableTablePage } from '@/components/ui/pager';

export type DataTablePaging = Readonly<{ noun: string; resetKey?: string }>;

export function useRowPaging(children: ReactNode, paging: DataTablePaging | undefined) {
  const rows = paging ? Children.toArray(children) : [];
  const { page, setPage, pageCount, from, to, pageSize, pageSizeControl } = useResizableTablePage(
    rows.length,
    { resetKey: paging?.resetKey },
  );
  if (!paging) return null;
  return {
    rows: rows.slice(Math.max(0, from - 1), to),
    pageSize: pageCount > 1 ? pageSize : undefined,
    pager: {
      range: { from, to, total: rows.length, noun: paging.noun },
      pageSize: pageSizeControl,
      onFirst: () => setPage(1),
      ...pageNumberControls(page, pageCount, setPage),
    },
  };
}
