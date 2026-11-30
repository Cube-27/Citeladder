import { Card } from '@/components/marketing/screens/card';
import { Meter } from '@/components/ui/meter';
import { Sparkline } from '@/components/ui/sparkline';

import { ENGINE_NAMES, ENGINE_ROWS, KPIS } from './demo-data';
import {
  ScreenCard,
  ScreenChartCard,
  ScreenCols,
  ScreenStack,
  ScreenStat,
  ScreenTableCard,
  ScreenTabs,
} from './screen-parts';
import { BrandTable, VisibilityTrend, percent } from './visibility-demo';
import './screen-app.css';

export function ScreenVisibility() {
  return (
    <div className="cl-screen cl-screen--visibility">
      <Card>
        <div className="cl-screen-kpis">
          {KPIS.map((kpi) => (
            <div key={kpi.label} className="cl-screen-kpi">
              <ScreenStat label={kpi.label} value={kpi.value} unit={kpi.unit} change={kpi.change} />
              <Sparkline values={kpi.spark} tone="accent" />
            </div>
          ))}
        </div>
      </Card>
      <ScreenCols>
        <ScreenChartCard
          title="Visibility over time"
          controls={
            <ScreenTabs
              items={[{ label: '4 weeks' }, { label: '8 weeks' }, { label: '12 weeks' }]}
              selected="8 weeks"
            />
          }
          footnote="412 answers to 120 prompts across 4 engines, week of 27 Oct – 2 Nov 2026"
        >
          <VisibilityTrend height="lg" />
        </ScreenChartCard>
        <ScreenStack>
          <ScreenTableCard title="Brands">
            <BrandTable />
          </ScreenTableCard>
          <ScreenCard title="Acme Analytics by engine">
            <div className="cl-screen-meters">
              {ENGINE_ROWS.map((row) => (
                <Meter
                  key={row.engine}
                  label={ENGINE_NAMES[row.engine]}
                  value={row.visibility}
                  valueLabel={percent(row.visibility)}
                  tone="accent"
                />
              ))}
            </div>
          </ScreenCard>
        </ScreenStack>
      </ScreenCols>
    </div>
  );
}
