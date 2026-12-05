import { logoDevUrl } from './logo-dev';

const LOGO_REQUEST_PIXELS = 24;

export function brandMarkSources({
  logoUrl,
  websiteUrl,
}: Readonly<{ logoUrl?: string | null; websiteUrl?: string | null }>): string[] {
  return [logoUrl || null, logoDevUrl(websiteUrl, LOGO_REQUEST_PIXELS)].filter(
    (src) => src !== null,
  );
}
