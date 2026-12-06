import { useState } from 'react';

import { FieldGroup } from '@/components/ui/checklist-field';
import { Input } from '@/components/ui/input';
import { Stack } from '@/components/ui/layout';
import { RadioGroup } from '@/components/ui/radio-group';
import type { DiscoveryProfile } from '@/lib/api/brand-discoveries';
import { BUYER_TYPE_CHOICES, MARKET_SCOPE_CHOICES } from '@/lib/project/identity-facets';
import { sentenceCaseStatus } from '@/lib/utils';

export function hasConfirmedIcp(profile: DiscoveryProfile | null): profile is DiscoveryProfile {
  return Boolean(profile?.category.trim());
}

const MAX_CATEGORY_CHOICES = 3;

function categoryChoices(profile: DiscoveryProfile): string[] {
  const seen = new Set<string>();
  const choices: string[] = [];
  for (const candidate of [
    profile.category,
    ...profile.category_options,
    ...profile.category_aliases,
  ]) {
    const item = candidate.trim();
    const key = sentenceCaseStatus(item).toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    choices.push(item);
    if (choices.length === MAX_CATEGORY_CHOICES) break;
  }
  return choices;
}

type IcpPart = Readonly<{
  profile: DiscoveryProfile;
  onChange: (profile: DiscoveryProfile) => void;
}>;

export function IcpCategory({ profile, onChange, note }: IcpPart & Readonly<{ note?: string }>) {
  const [choices] = useState(() => categoryChoices(profile));
  const setCategory = (category: string) => onChange({ ...profile, category });
  const isChoice = choices.includes(profile.category);

  return (
    <FieldGroup label="What you sell" note={note}>
      <Stack gap="compact">
        {choices.length > 0 ? (
          <RadioGroup
            ariaLabel="What you sell"
            value={isChoice ? profile.category : ''}
            options={choices.map((option) => ({
              value: option,
              label: sentenceCaseStatus(option),
            }))}
            onValueChange={(value) => {
              if (value) setCategory(value);
            }}
          />
        ) : null}
        <Input
          aria-label="Describe what you sell"
          value={isChoice ? '' : profile.category}
          onChange={(event) => setCategory(event.target.value)}
          placeholder="Or describe it, e.g. ecommerce implementation agency"
        />
      </Stack>
    </FieldGroup>
  );
}

export function IcpAudience({ profile, onChange }: IcpPart) {
  const update = <K extends keyof DiscoveryProfile>(key: K, value: DiscoveryProfile[K]) =>
    onChange({ ...profile, [key]: value });

  return (
    <>
      <FieldGroup label="Who buys it">
        <RadioGroup
          variant="cards"
          columns={3}
          ariaLabel="Who buys it"
          value={profile.business_type ?? ''}
          options={BUYER_TYPE_CHOICES}
          onValueChange={(value) => {
            if (value) update('business_type', value);
          }}
        />
      </FieldGroup>

      <FieldGroup label="Where they buy it">
        <RadioGroup
          variant="cards"
          columns={2}
          ariaLabel="Where they buy it"
          value={profile.market_scope ?? ''}
          options={MARKET_SCOPE_CHOICES}
          onValueChange={(value) => {
            if (value) update('market_scope', value);
          }}
        />
      </FieldGroup>
    </>
  );
}
