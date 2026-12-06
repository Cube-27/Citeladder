import { INTEGRATIONS_PAGE } from '@/lib/marketing-content/integrations';

import { SiteActions } from '../primitives/button';
import { IntegrationCards } from '../sections/integration-cards';
import { PageHero } from '../sections/heroes';
import { PageSection } from '../sections/page-section';
import { SiteArrowLink } from '../sections/site-parts';
import { CtaBand, FaqList } from '../sections/steps-faq-cta';
import { CatalogFrame } from '../screens/screen-catalog';

import { INTEGRATION_GROUPS } from './integrations-data';
import { PlatformRelated } from './platform-page';

export function IntegrationsPageContent() {
  const page = INTEGRATIONS_PAGE;
  return (
    <>
      <PageHero
        size="2xl"
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Platform' }, { label: 'Integrations' }]}
        title={page.heading}
        lead={page.lead}
        actions={<SiteActions />}
      >
        <CatalogFrame screen="integrations" />
      </PageHero>

      {INTEGRATION_GROUPS.map((group) => (
        <PageSection
          key={group.id}
          id={group.id}
          title={group.title}
          lead={group.lead}
          action={<SiteArrowLink href={group.link.href}>{group.link.label}</SiteArrowLink>}
        >
          <IntegrationCards items={group.items} />
        </PageSection>
      ))}

      <PageSection id="faq" title="Frequently asked questions" layout="aside">
        <FaqList items={page.faqs.map((faq) => ({ question: faq.q, answer: faq.a }))} exclusive />
      </PageSection>

      <PlatformRelated related={page.related} cta="setup" />

      <PageSection label="Get started">
        <CtaBand title={page.closing} actions={<SiteActions />} />
      </PageSection>
    </>
  );
}
