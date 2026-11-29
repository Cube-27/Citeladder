import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import type {
  CustomerVoiceEstimate,
  CustomerVoiceSiteKind,
  CustomerVoiceSites,
} from '@citeladder/contracts/customer-voice';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ValuesInput } from '@/components/ui/chip-input';
import { Inline } from '@/components/ui/layout';
import { Notice } from '@/components/ui/notice';
import { SettingRow, SettingRows, SettingsGroup } from '@/components/ui/setting-row';
import { ShareSwatch } from '@/components/ui/share-bar';
import { customerVoiceMutations } from '@/lib/api/customer-voice';
import type { ProjectScope } from '@/lib/api/query-keys/scope';
import { GROUP_TONE, SOURCE_GROUPS, type SourceGroup } from '@/lib/customer-voice/view';

const SITE_KIND = {
  review: 'review_site',
  forum: 'forum',
  blog: 'blog',
  social: null,
  reddit: null,
} as const satisfies Record<SourceGroup, CustomerVoiceSiteKind | null>;

function groupNote(group: SourceGroup, defaults: CustomerVoiceEstimate | undefined) {
  if (group === 'social') return 'Public posts';
  if (group === 'reddit' && defaults && !defaults.sources.includes('reddit'))
    return 'Off by default';
  return undefined;
}

const KINDS = ['review_site', 'forum', 'blog'] as const satisfies readonly CustomerVoiceSiteKind[];

const sameSites = (a: CustomerVoiceSites, b: CustomerVoiceSites) =>
  KINDS.every((kind) => a[kind].join('\n') === b[kind].join('\n'));

export function useSitesDraft(scope: ProjectScope, saved: CustomerVoiceSites | undefined) {
  const save = useMutation(customerVoiceMutations.sites(scope));
  const [draft, setDraft] = useState<CustomerVoiceSites | null>(null);
  const shown = draft ?? saved;
  return {
    save,
    draft,
    shown,
    unsaved: draft !== null || save.isPending,
    change: (kind: CustomerVoiceSiteKind, values: string[]) => {
      if (!shown || !saved) return;
      save.reset();
      const next = { ...shown, [kind]: values };
      setDraft(sameSites(next, saved) ? null : next);
    },
    submit: () => {
      if (draft) save.mutate(draft, { onSuccess: () => setDraft(null) });
    },
    reset: () => {
      save.reset();
      setDraft(null);
    },
  };
}

export function SourcesEditor({
  sites,
  defaults,
  groups,
  onToggle,
}: Readonly<{
  sites: ReturnType<typeof useSitesDraft>;
  defaults: CustomerVoiceEstimate | undefined;
  groups: readonly SourceGroup[];
  onToggle: (group: SourceGroup) => void;
}>) {
  const { save, draft, shown, change, submit } = sites;
  return (
    <SettingsGroup
      title="Sources"
      description={groups.length ? undefined : 'Pick at least one source.'}
    >
      <Notice kind="mutation" error={save.error} act="save the sites" />
      <SettingRows
        label="Sources"
        foot={
          draft ? (
            <Button pending={save.isPending} onClick={submit}>
              Save sites
            </Button>
          ) : undefined
        }
      >
        {SOURCE_GROUPS.map((group) => {
          const kind = SITE_KIND[group.value];
          return (
            <SettingRow
              key={group.value}
              label={
                <Checkbox
                  checked={groups.includes(group.value)}
                  onCheckedChange={() => onToggle(group.value)}
                  label={
                    <Inline as="span">
                      <ShareSwatch tone={GROUP_TONE[group.value]} />
                      {group.label}
                    </Inline>
                  }
                />
              }
              value={groupNote(group.value, defaults)}
              control={
                kind && shown ? (
                  <ValuesInput
                    label={group.label}
                    items={shown[kind].map((value) => ({ value }))}
                    onChange={(items) =>
                      change(
                        kind,
                        items.map((item) => item.value),
                      )
                    }
                    placeholder="example.com"
                  />
                ) : undefined
              }
            />
          );
        })}
      </SettingRows>
    </SettingsGroup>
  );
}
