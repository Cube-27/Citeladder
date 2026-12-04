import { policy } from '../config.ts';

const cv = policy.customer_voice;

export function normalised(text: string) {
  return text
    .normalize('NFKD')
    .replaceAll(/\p{M}+/gu, '')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function mentionsBrand(text: string, brand: string) {
  const words = normalised(brand);
  if (!words) return false;
  const padded = ` ${normalised(text)} `;
  return padded.includes(` ${words} `) || padded.includes(` ${words.replaceAll(' ', '')} `);
}

export function verifiedQuote(quote: string, pageText: string): string | null {
  const clean = Array.from(quote.trim().replaceAll(/\s+/gu, ' '))
    .slice(0, cv.quote_max_chars)
    .join('');
  const key = normalised(clean);
  if (key.length < cv.quote_min_chars) return null;
  return pageText.includes(key) ? clean : null;
}
