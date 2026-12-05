import type { BillingQuote } from '@/lib/api/billing';
import { formatMoney } from '@/lib/billing/catalog';

import { Joined } from '@/components/ui/joined';
import { DisplayTime } from '@/components/ui/display-time';
import { FactList } from '@/components/ui/facts';
import { Stack } from '@/components/ui/layout';
import { Text } from '@/components/ui/typography';

const TREATMENT_LABEL: Record<BillingQuote['tax_treatment'], string> = {
  CGST_SGST: 'GST within Maharashtra (CGST + SGST)',
  IGST: 'GST outside Maharashtra (IGST)',
  EXPORT_ZERO_RATED: 'Export of service, zero-rated',
};

export function BillingQuoteSummary({
  quote,
  currencyMinorUnits = 2,
}: Readonly<{ quote: BillingQuote; currencyMinorUnits?: number }>) {
  const money = (value: BillingQuote['total_price']) => formatMoney(value, currencyMinorUnits);
  const lines: [string, string][] = [['Price', money(quote.subtotal_price)]];
  if (quote.discount.amount_minor > 0) lines.push(['Discount', `−${money(quote.discount)}`]);
  if (quote.taxable_value.amount_minor !== quote.subtotal_price.amount_minor) {
    lines.push(['Taxable value', money(quote.taxable_value)]);
  }
  const combined = Number(quote.tax_rate) * 100;
  for (const [label, value, share] of [
    ['CGST', quote.cgst, 0.5],
    ['SGST', quote.sgst, 0.5],
    ['IGST', quote.igst, 1],
  ] as const) {
    if (value.amount_minor > 0) {
      lines.push([`${label} (${Number((combined * share).toFixed(2))}%)`, money(value)]);
    }
  }
  return (
    <Text as="output" variant="description" box="block">
      <Stack gap="compact">
        <span>
          <Joined
            parts={[
              'Quote',
              TREATMENT_LABEL[quote.tax_treatment],
              <span key="valid">
                valid until <DisplayTime value={quote.expires_at} />
              </span>,
            ]}
          />
        </span>
        <FactList
          layout="spread"
          facts={lines.map(([label, value]) => ({ label, value }))}
          total={{ label: 'Total', value: money(quote.total_price) }}
        />
      </Stack>
    </Text>
  );
}
