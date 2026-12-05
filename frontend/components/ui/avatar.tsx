import { cn, emailDisplayName, emailInitials } from '@/lib/utils';

export function Avatar({
  name,
  tone = 'neutral',
}: Readonly<{ name: string; tone?: 'neutral' | 'self' }>) {
  return (
    <span
      aria-hidden
      className={cn(
        'text-caption font-emphasis grid shrink-0 place-items-center overflow-hidden rounded-full border border-transparent uppercase',
        tone === 'self' ? 'bg-primary text-on-primary size-6' : 'bg-well text-ink size-7',
      )}
    >
      {tone === 'self' ? emailDisplayName(name).charAt(0) : emailInitials(name)}
    </span>
  );
}
