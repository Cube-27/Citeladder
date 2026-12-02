import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';

import { ProductFrame } from './product-frame';
import { ArtAnswer } from '../art/art-answers';

describe('ProductFrame', () => {
  it('shows a screen as one named picture with no tab stops', () => {
    render(
      <ProductFrame label="Answer record">
        <ArtAnswer />
      </ProductFrame>,
    );

    const picture = screen.getByRole('img', { name: 'Answer record' });
    expect(picture.firstElementChild).toHaveAttribute('inert');
  });
});
