import type { ReactNode } from 'react';

import { ConnectStrip } from '@/components/mcp/connect-strip';
import { docsHref } from '@/lib/config/docs';
import { PLATFORM_GROUPS, platformLabel } from '@/lib/marketing-content/nav';
import { PLATFORM_GUIDES } from '@/lib/marketing-content/platform-guides';
import type { PlatformCta, PlatformPage } from '@/lib/marketing-content/platform-pages';

import { ConnectorRoll } from '../art/connector-roll';
import { ButtonLink, DemoButtonLink, SiteActions } from '../primitives/button';
import { EngineStrip, QuestionCards, RelatedCards } from '../sections/cards';
import { Bento, FeatureCard, FeatureSplit, type BentoSpan } from '../sections/features';
import { PageHero } from '../sections/heroes';
import { PageSection } from '../sections/page-section';
import { SiteArrowLink, columnsFor } from '../sections/site-parts';
import { CtaBand, FaqList, Steps } from '../sections/steps-faq-cta';
import { CatalogFrame } from '../screens/screen-catalog';

import { AGENT_CONNECTORS } from './integrations-data';

export function PlatformActions({ cta }: Readonly<{ cta: PlatformCta }>) {
  if (cta !== 'mcp') return <SiteActions />;
  return (
    <>
      <ButtonLink href={docsHref('/mcp/')}>Read the MCP docs</ButtonLink>
      <DemoButtonLink variant="soft" />
    </>
  );
}

type Feature = PlatformPage['features'][number];
type ScreenedFeature = Readonly<{ feature: Feature; media: ReactNode }>;

type FeatureGroup =
  | { kind: 'splits'; items: ScreenedFeature[] }
  | { kind: 'cards'; features: Feature[] };

function pushSplit(groups: FeatureGroup[], item: ScreenedFeature) {
  const last = groups.at(-1);
  if (last?.kind === 'splits') last.items.push(item);
  else groups.push({ kind: 'splits', items: [item] });
}

function pushCard(groups: FeatureGroup[], feature: Feature) {
  const last = groups.at(-1);
  if (last?.kind === 'cards') last.features.push(feature);
  else groups.push({ kind: 'cards', features: [feature] });
}

function groupFeatures(features: readonly Feature[]): FeatureGroup[] {
  const groups: FeatureGroup[] = [];
  for (const feature of features) {
    const { media } = feature;
    switch (media.kind) {
      case 'split':
        pushSplit(groups, { feature, media: <CatalogFrame screen={media.screen} /> });
        break;
      case 'connectors':
        pushSplit(groups, { feature, media: <ConnectorRoll items={AGENT_CONNECTORS} /> });
        break;
      case 'card':
        pushCard(groups, feature);
        break;
      default: {
        const exhaustive: never = media;
        return exhaustive;
      }
    }
  }
  return groups;
}

function cardSpans(count: number): readonly BentoSpan[] {
  if (count === 1) return [12];
  if (count === 2) return [6, 6];
  if (count === 3) return [4, 4, 4];
  if (count === 4) return [7, 5, 5, 7];
  return Array.from({ length: count }, (): BentoSpan => 6);
}

function FeatureCards({ features }: Readonly<{ features: readonly Feature[] }>) {
  const spans = cardSpans(features.length);
  const wide = features.length === 1;
  return (
    <Bento
      cells={features.map((feature, index) => ({
        key: feature.title,
        span: spans[index] ?? 6,
        content: (
          <FeatureCard
            wide={wide}
            text="lead"
            title={feature.title}
            body={feature.body}
            points={feature.points}
          />
        ),
      }))}
    />
  );
}

function Features({ page }: Readonly<{ page: PlatformPage }>) {
  const cardsHeading = `${platformLabel(page.path) ?? 'Platform'} features`;
  const splitSide = new Map(
    page.features
      .filter((feature) => feature.media.kind !== 'card')
      .map((feature, index) => [feature.title, index % 2 === 1]),
  );
  return (
    <>
      {groupFeatures(page.features).map((group) => {
        switch (group.kind) {
          case 'splits':
            return (
              <PageSection
                key={group.items[0]?.feature.title}
                label={group.items[0]?.feature.title}
              >
                {group.items.map(({ feature, media }) => (
                  <FeatureSplit
                    key={feature.title}
                    as="h2"
                    title={feature.title}
                    body={feature.body}
                    points={feature.points}
                    reverse={splitSide.get(feature.title) === true}
                    media={media}
                  />
                ))}
              </PageSection>
            );
          case 'cards':
            return (
              <PageSection key={group.features[0]?.title} label={cardsHeading} labelHeading>
                <FeatureCards features={group.features} />
              </PageSection>
            );
          default: {
            const exhaustive: never = group;
            return exhaustive;
          }
        }
      })}
    </>
  );
}

export function PlatformRelated({ related, cta }: Readonly<Pick<PlatformPage, 'related' | 'cta'>>) {
  const items = related.flatMap((href) => {
    const product = PLATFORM_GROUPS.flatMap((group) => group.items).find(
      (item) => item.href === href,
    );
    const entry = product ?? PLATFORM_GUIDES[href];
    return entry ? [{ href, title: entry.title, body: entry.desc }] : [];
  });
  if (!items.length) return null;
  return (
    <PageSection title="Keep exploring">
      <RelatedCards items={items} layout="columns" />
      {cta === 'mcp' && (
        <SiteArrowLink href={docsHref('/mcp/')}>MCP setup and tool reference</SiteArrowLink>
      )}
    </PageSection>
  );
}

export function PlatformPageContent({ page }: Readonly<{ page: PlatformPage }>) {
  const label = platformLabel(page.path) ?? 'Platform';
  return (
    <>
      <PageHero
        size="2xl"
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Platform' }, { label }]}
        title={page.heading}
        lead={page.lead}
        actions={
          page.cta === 'mcp' ? (
            <div className="cl-connect-panel">
              <ConnectStrip />
            </div>
          ) : (
            <PlatformActions cta={page.cta} />
          )
        }
        meta={page.note}
      >
        <CatalogFrame screen={page.screen} />
      </PageHero>

      <PageSection label="Engines">
        <EngineStrip />
      </PageSection>

      <PageSection label={`${label} highlights`} labelHeading>
        <ul className="cl-tiles cl-tiles--rows" data-tile-cols={columnsFor(page.highlights.length)}>
          {page.highlights.map((highlight) => (
            <li key={highlight.title}>
              <FeatureCard title={highlight.title} body={highlight.body} />
            </li>
          ))}
        </ul>
      </PageSection>

      <Features page={page} />

      <PageSection title="How it works">
        <Steps items={page.steps} />
      </PageSection>

      <PageSection
        title="Questions you can answer"
        lead="CiteLadder answers each one from the AI answers and site data it has recorded."
      >
        <QuestionCards questions={page.questions} />
      </PageSection>

      <PageSection id="faq" title="Frequently asked questions" layout="aside">
        <FaqList items={page.faqs.map((faq) => ({ question: faq.q, answer: faq.a }))} exclusive />
      </PageSection>

      <PlatformRelated related={page.related} cta={page.cta} />

      <PageSection label="Get started">
        <CtaBand title={page.closing} actions={<PlatformActions cta={page.cta} />} />
      </PageSection>
    </>
  );
}
