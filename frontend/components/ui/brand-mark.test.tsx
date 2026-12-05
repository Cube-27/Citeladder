import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { brandInitials } from '@/lib/brand/initials';

import { BrandMark } from './brand-mark';

function failForGood(container: HTMLElement) {
  for (const wait of [2_000, 15_000, 45_000]) {
    fireEvent.error(container.querySelector('img')!);
    act(() => vi.advanceTimersByTime(wait));
  }
  fireEvent.error(container.querySelector('img')!);
}

describe('BrandMark', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('derives stable one- and two-word initials', () => {
    expect(brandInitials('Acme')).toBe('AC');
    expect(brandInitials('Acme Corporation')).toBe('AC');
    expect(brandInitials('')).toBe('?');
    expect(brandInitials('EY (Ernst & Young)')).toBe('EY');
    expect(brandInitials('PwC (PricewaterhouseCoopers)')).toBe('PW');
    expect(brandInitials('(((')).toBe('?');
    expect(brandInitials('\u{1D54F} Corp')).toBe('\u{1D54F}C');
  });

  it('keeps a neutral placeholder through a rate-limited load and shows the logo on retry', () => {
    const { container } = render(
      <BrandMark name="Acme Corporation" logoUrl="/api/v1/projects/acme/logo" />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/api/v1/projects/acme/logo');
    expect(container.textContent).toBe('');

    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('');

    act(() => vi.advanceTimersByTime(2_000));
    const retried = container.querySelector('img')!;
    expect(retried.getAttribute('src')).toBe('/api/v1/projects/acme/logo');
    fireEvent.load(retried);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/api/v1/projects/acme/logo');
    expect(container.textContent).toBe('');
  });

  it('falls back to the first letter only once every retry has failed', () => {
    const { container } = render(
      <BrandMark name="Hooli Corporation" logoUrl="/api/v1/projects/hooli/logo" />,
    );
    for (const wait of [2_000, 15_000, 45_000]) {
      fireEvent.error(container.querySelector('img')!);
      expect(container.textContent).toBe('');
      act(() => vi.advanceTimersByTime(wait));
    }
    fireEvent.error(container.querySelector('img')!);

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('H');
  });

  it('never shows the letter for a logo that already loaded in this session', () => {
    const first = render(<BrandMark name="Stark" logoUrl="/api/v1/projects/stark/logo" />);
    fireEvent.load(first.container.querySelector('img')!);
    first.unmount();

    const { container } = render(<BrandMark name="Stark" logoUrl="/api/v1/projects/stark/logo" />);
    failForGood(container);

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('');
  });

  it('shows the letter at once when a remounted mark meets a logo that already failed', () => {
    const first = render(<BrandMark name="Initech" logoUrl="/api/v1/projects/initech/logo" />);
    failForGood(first.container);
    first.unmount();

    const { container } = render(
      <BrandMark name="Initech" logoUrl="/api/v1/projects/initech/logo" />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('I');
  });

  it('tries a failed logo again once the retry window has passed', () => {
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    const first = render(<BrandMark name="Umbrella" logoUrl="/api/v1/projects/umbrella/logo" />);
    failForGood(first.container);
    first.unmount();
    vi.setSystemTime(new Date('2026-12-03T10:06:03Z'));

    const { container } = render(
      <BrandMark name="Umbrella" logoUrl="/api/v1/projects/umbrella/logo" />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      '/api/v1/projects/umbrella/logo',
    );
  });

  it('renders the letter immediately when no cache entry exists', () => {
    const { container } = render(<BrandMark name="Globex" logoUrl={null} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('G');
  });

  it('keeps a whole code point as the letter', () => {
    const { container } = render(<BrandMark name={'\u{1D54F} Corp'} />);
    expect(container.textContent).toBe('\u{1D54F}');
  });

  describe('with a Logo.dev token configured', () => {
    async function renderWithToken(ui: (mod: typeof import('./brand-mark')) => React.ReactElement) {
      process.env.NEXT_PUBLIC_LOGO_DEV_PUBLISHABLE = 'pk_test';
      vi.resetModules();
      const mod = await import('./brand-mark');
      return render(ui(mod));
    }

    afterEach(() => {
      delete process.env.NEXT_PUBLIC_LOGO_DEV_PUBLISHABLE;
      vi.resetModules();
    });

    it('falls back to the CDN when the cached asset fails, then to the letter', async () => {
      const { container } = await renderWithToken(({ BrandMark: Mark }) => (
        <Mark
          name="Acme Corporation"
          logoUrl="/api/v1/projects/acme/logo"
          websiteUrl="https://www.acme.com/store"
        />
      ));

      const cached = container.querySelector('img');
      expect(cached?.getAttribute('src')).toMatch(/\/api\/v1\/projects\/acme\/logo$/);

      failForGood(container);

      const remote = container.querySelector('img');
      const src = remote?.getAttribute('src') ?? '';
      expect(src).toContain('https://img.logo.dev/www.acme.com?');
      expect(src).toContain('fallback=404');

      failForGood(container);

      expect(container.querySelector('img')).toBeNull();
      expect(container.textContent).toBe('A');
    });

    it('uses the CDN directly when there is no cached asset', async () => {
      const { container } = await renderWithToken(({ BrandMark: Mark }) => (
        <Mark name="Myntra" logoUrl={null} websiteUrl="https://www.myntra.com" />
      ));
      expect(container.querySelector('img')?.getAttribute('src')).toContain(
        'https://img.logo.dev/www.myntra.com?',
      );
    });

    it('shows the letter when the website URL cannot yield a domain', async () => {
      const { container } = await renderWithToken(({ BrandMark: Mark }) => (
        <Mark name="No Site" logoUrl={null} websiteUrl="not a url" />
      ));
      expect(container.querySelector('img')).toBeNull();
      expect(container.textContent).toBe('N');
    });
  });
});
