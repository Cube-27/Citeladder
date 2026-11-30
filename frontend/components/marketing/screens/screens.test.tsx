import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';

import { ProductFrame } from './product-frame';
import { Rungs } from './rungs';
import { ArtAnswer } from '../art/art-answers';

describe('ProductFrame', () => {
  it('shows a screen as one named picture with no tab stops, captioned underneath', () => {
    render(
      <ProductFrame label="Answer record" title="One answer" caption="Its sources and brands.">
        <ArtAnswer />
      </ProductFrame>,
    );

    const picture = screen.getByRole('img', { name: 'Answer record' });
    expect(picture.firstElementChild).toHaveAttribute('inert');
    expect(screen.getByRole('figure').textContent).toMatch(/One answer\s*Its sources and brands\./);
  });
});

describe('Rungs', () => {
  it('always carries the citation level as words', () => {
    const { rerender } = render(<Rungs level={2} />);
    expect(screen.getByText('Cited')).toHaveClass('sr-only');
    rerender(<Rungs level={3} showLabel />);
    expect(screen.getByText('Top source')).not.toHaveClass('sr-only');
  });
});
