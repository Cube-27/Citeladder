import { CheckoutConsent } from '@/components/billing/billing-policies';
import { BillingQuoteSummary } from '@/components/billing/quote-summary';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { SettingRows, SettingsGroup } from '@/components/ui/setting-row';
import { Text } from '@/components/ui/typography';
import { DisplayTime } from '@/components/ui/display-time';
import { X } from '@/lib/icons';
import type { BillingCatalog } from '@/lib/api/billing';
import { catalogPlanByKey, formatMoney } from '@/lib/billing/catalog';
import type { useSubscriptionCheckout } from '@/lib/billing/use-subscription-checkout';

type Checkout = ReturnType<typeof useSubscriptionCheckout>;

const KIND_TITLE = {
  base: 'Review your subscription',
  upgrade: 'Review your upgrade',
  addon: 'Review your add-on',
  topup: 'Review your top-up',
} as const;

export function PurchaseReview({
  checkout,
  catalog,
  itemName,
  renewsOn = null,
}: Readonly<{
  checkout: Checkout;
  catalog: BillingCatalog;
  itemName: (key: string) => string;
  renewsOn?: string | null;
}>) {
  const prepared = checkout.prepared;
  if (prepared?.status !== 'pending') return null;
  const upgradedPlan =
    prepared.kind === 'upgrade' ? catalogPlanByKey(catalog, prepared.catalog_key) : undefined;
  return (
    <SettingsGroup
      title={KIND_TITLE[prepared.kind]}
      description={
        <>
          {itemName(prepared.catalog_key)}
          {prepared.quantity > 1 ? ` × ${prepared.quantity}` : ''}
          {prepared.kind === 'upgrade' ? ' · prorated for the rest of this period' : ''}
        </>
      }
    >
      <SettingRows
        foot={
          <>
            <Button variant="quiet" disabled={checkout.confirming} onClick={checkout.resetPrepared}>
              <Icon icon={X} />
              Not now
            </Button>
            <Button
              pending={checkout.confirming}
              pendingLabel="Opening checkout…"
              variant="primary"
              disabled={checkout.confirming}
              onClick={() => void checkout.confirmPrepared().catch(() => undefined)}
            >
              Confirm and pay
            </Button>
          </>
        }
      >
        <BillingQuoteSummary
          quote={prepared.quote}
          currencyMinorUnits={catalog.currency_minor_units}
        />
        {upgradedPlan?.base_price ? (
          <Text as="p" variant="body" tone="ink-2">
            Then renews at {formatMoney(upgradedPlan.base_price, catalog.currency_minor_units)} a
            month before tax
            {renewsOn ? (
              <>
                , starting <DisplayTime value={renewsOn} dateOnly />
              </>
            ) : (
              ' from your next renewal'
            )}
            .
          </Text>
        ) : null}
        <CheckoutConsent recurring={prepared.kind === 'base'} />
      </SettingRows>
    </SettingsGroup>
  );
}
