// @vitest-environment node
import { describe, expect, it } from 'vite-plus/test';

import { tableChart } from './table-chart';

describe('tableChart', () => {
  it('charts the percent columns of a table and skips the others', () => {
    expect(
      tableChart([
        ['Brand', 'From memory', 'Prompts named in every run', 'Told to search'],
        ['Xero', '85%', '15', '68.3%'],
        ['QuickBooks', '80%', '12', '—'],
        ['Wave', '65%', '9', '40%'],
        ['Zoho', '55%', '7', '35%'],
        ['Sage', '50%', '6', '30%'],
      ]),
    ).toEqual({
      groups: ['Xero', 'QuickBooks', 'Wave', 'Zoho', 'Sage'],
      series: [
        { label: 'From memory', values: [85, 80, 65, 55, 50] },
        { label: 'Told to search', values: [68.3, null, 40, 35, 30] },
      ],
    });
  });

  it('turns a wide table of few rows into one series per row', () => {
    expect(
      tableChart([
        ['Model', 'Median words', 'A', 'B', 'C', 'D'],
        ['Haiku', '12', '10%', '20%', '30%', '40%'],
        ['Sonnet', '14', '50%', '60%', '70%', '80%'],
      ]),
    ).toEqual({
      groups: ['A', 'B', 'C', 'D'],
      series: [
        { label: 'Haiku', values: [10, 20, 30, 40] },
        { label: 'Sonnet', values: [50, 60, 70, 80] },
      ],
    });
  });

  it('draws nothing for a table without a percent column', () => {
    expect(
      tableChart([
        ['Operator', 'Token'],
        ['OpenAI', 'GPTBot'],
        ['Apple', 'Applebot'],
      ]),
    ).toBeNull();
  });
});
