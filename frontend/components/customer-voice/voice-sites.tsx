import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import type {
  CustomerVoiceSiteKind,
  CustomerVoiceSites,
} from '@citeladder/contracts/customer-voice';

import { Button } from '@/components/ui/button';
import { ChipInput } from '@/components/ui/chip-input';
import { Disclosure } from '@/components/ui/disclosure';
import { Notice } from '@/components/ui/notice';
import { customerVoiceMutations } from '@/lib/api/customer-voice';
import type { ProjectScope } from '@/lib/api/query-keys/scope';

const KINDS = [
  { kind: 'review_site', label: 'Review sites' },
  { kind: 'forum', label: 'Forums' },
  { kind: 'blog', label: 'Blogs' },
] as const satisfies readonly { kind: CustomerVoiceSiteKind; label: string }[];

export function SitesEditor({
  scope,
  sites,
}: Readonly<{ scope: ProjectScope; sites: CustomerVoiceSites }>) {
  const save = useMutation(customerVoiceMutations.sites(scope));
  const [draft, setDraft] = useState<CustomerVoiceSites | null>(null);
  const shown = draft ?? sites;
  const change = (kind: CustomerVoiceSiteKind, values: string[]) => {
    save.reset();
    setDraft({ ...shown, [kind]: values });
  };
  const submit = () => {
    if (draft) save.mutate(draft, { onSuccess: () => setDraft(null) });
  };
  return (
    <Disclosure title="Edit sites">
      <Notice kind="mutation" error={save.error} act="save the sites" />
      {KINDS.map(({ kind, label }) => (
        <ChipInput
          key={kind}
          label={label}
          items={shown[kind].map((value) => ({ value }))}
          onChange={(items) =>
            change(
              kind,
              items.map((item) => item.value),
            )
          }
          placeholder="example.com"
        />
      ))}
      <Button disabled={draft === null} pending={save.isPending} onClick={submit}>
        Save sites
      </Button>
    </Disclosure>
  );
}
