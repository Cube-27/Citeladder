import type { ReactNode } from 'react';

import { FlowPage } from '@/components/templates/flow-page';
import { AuthShowcase } from '@/components/ui/auth-showcase';
import { HomeLink } from '@/components/ui/flow-chrome';
import { Stack } from '@/components/ui/layout';
import { TextLink } from '@/components/ui/text-link';
import { websiteHref } from '@/lib/config/app-link';
import { PARENT_COMPANY } from '@/lib/marketing-content/legal';

const COPYRIGHT_YEAR = new Date().getFullYear();

export function AuthRouteShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <FlowPage
      label="Account access"
      kicker={null}
      brand={false}
      top
      footer={<AuthLegalFooter />}
      aside={<AuthShowcase />}
    >
      <Stack gap="page-top">
        <HomeLink size={28} box="justify-self-center" />
        {children}
      </Stack>
    </FlowPage>
  );
}

function AuthLegalFooter() {
  return (
    <>
      © {COPYRIGHT_YEAR} CiteLadder, a {PARENT_COMPANY.name} product{' '}
      <span aria-hidden="true">·</span>{' '}
      <TextLink asChild tone="muted" text="inherit">
        <a href={websiteHref('/privacy')} target="_blank" rel="noreferrer">
          Privacy
        </a>
      </TextLink>{' '}
      <span aria-hidden="true">·</span>{' '}
      <TextLink asChild tone="muted" text="inherit">
        <a href={websiteHref('/terms')} target="_blank" rel="noreferrer">
          Terms
        </a>
      </TextLink>
    </>
  );
}
