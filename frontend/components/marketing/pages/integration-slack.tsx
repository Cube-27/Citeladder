import { SLACK_INSTALL_URL, SLACK_PAGE } from '@/lib/marketing-content/integrations';

import { ArtSlackApproval } from '../art/art-slack';
import { FeatureCard } from '../sections/features';
import { PageHero } from '../sections/heroes';
import { PageSection } from '../sections/page-section';
import { RelatedCards } from '../sections/cards';
import { columnsFor } from '../sections/site-parts';
import { CtaBand, FaqList, Steps } from '../sections/steps-faq-cta';
import { ProductFrame } from '../screens/product-frame';

export function AddToSlackButton() {
  return (
    <a href={SLACK_INSTALL_URL}>
      <img
        alt="Add to Slack"
        height="40"
        width="139"
        src="https://platform.slack-edge.com/img/add_to_slack.png"
        srcSet="https://platform.slack-edge.com/img/add_to_slack.png 1x, https://platform.slack-edge.com/img/add_to_slack@2x.png 2x"
      />
    </a>
  );
}

function Tiles({
  items,
}: Readonly<{ items: readonly Readonly<{ title: string; body: string }>[] }>) {
  return (
    <ul className="cl-tiles cl-tiles--rows" data-tile-cols={columnsFor(items.length)}>
      {items.map((item) => (
        <li key={item.title}>
          <FeatureCard title={item.title} body={item.body} />
        </li>
      ))}
    </ul>
  );
}

const SUPPORT = [
  {
    href: '/contact',
    title: 'Contact support',
    body: 'Questions about installing or using CiteLadder in Slack.',
  },
  { href: '/privacy', title: 'Privacy policy', body: 'How CiteLadder handles your data.' },
] as const;

export function SlackPageContent() {
  const page = SLACK_PAGE;
  return (
    <>
      <PageHero
        size="2xl"
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Integrations', href: '/platform/integrations' },
          { label: 'Slack' },
        ]}
        title={page.heading}
        lead={page.lead}
        actions={<AddToSlackButton />}
        meta={page.meta}
      >
        <ProductFrame
          label="A Slack message the CiteLadder Agent drafted, waiting for approval"
          stage
        >
          <ArtSlackApproval />
        </ProductFrame>
      </PageHero>

      <PageSection title="What the Agent can do in Slack">
        <Tiles items={page.capabilities} />
      </PageSection>

      <PageSection title="Install CiteLadder in Slack">
        <Steps items={page.steps} />
      </PageSection>

      <PageSection title="Permissions and your data">
        <Tiles items={page.safeguards} />
      </PageSection>

      <PageSection id="faq" title="Frequently asked questions" layout="aside">
        <FaqList items={page.faqs.map((faq) => ({ question: faq.q, answer: faq.a }))} exclusive />
      </PageSection>

      <PageSection title="Support">
        <RelatedCards items={SUPPORT} layout="columns" />
      </PageSection>

      <PageSection label="Get started">
        <CtaBand title={page.closing} actions={<AddToSlackButton />} />
      </PageSection>
    </>
  );
}
