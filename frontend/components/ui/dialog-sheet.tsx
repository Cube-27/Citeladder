import { useCallback, type ReactNode } from 'react';

import { IconButton } from '@/components/ui/button';
import { SHEET_FACE } from '@/components/ui/slip';
import { Text } from '@/components/ui/typography';
import { X } from '@/lib/icons';
import { cn } from '@/lib/utils';

const FIRST_FIELD = 'input:not([type=hidden], [disabled]), textarea, select';

export function DialogSheet({
  id,
  label,
  lead,
  title,
  description,
  onClose,
  children,
}: Readonly<{
  id?: string;
  label: string;
  lead?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}>) {
  const holdFocus = useCallback((node: HTMLElement | null) => {
    const opener = document.activeElement;
    node?.querySelector<HTMLElement>(FIRST_FIELD)?.focus();
    return () => {
      if (opener instanceof HTMLElement) requestAnimationFrame(() => opener.focus());
    };
  }, []);
  return (
    <>
      <div
        aria-hidden
        data-dialog-sheet-scrim=""
        className="bg-scrim absolute inset-0"
        onClick={onClose}
      />
      <section
        id={id}
        aria-label={label}
        data-dialog-sheet=""
        ref={holdFocus}
        className={cn(
          SHEET_FACE,
          'absolute inset-x-0 bottom-0 flex max-h-[85%] flex-col rounded-b-none',
        )}
      >
        <header className="border-rule p-modal flex items-start gap-3 border-b">
          {lead}
          <div className="min-w-0 flex-1">
            <Text as="h3" variant="heading">
              {title}
            </Text>
            {description ? (
              <Text as="p" variant="caption" tone="ink-2">
                {description}
              </Text>
            ) : null}
          </div>
          <IconButton icon={X} shape="close" label="Close" onClick={onClose} />
        </header>
        <div className="p-modal min-h-0 overflow-auto">{children}</div>
      </section>
    </>
  );
}
