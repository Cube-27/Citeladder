import { afterEach, describe, expect, it } from 'vite-plus/test';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  ANNOUNCEMENT_CLOSE_ATTRIBUTE,
  ANNOUNCEMENT_STORAGE_KEY,
  mountAnnouncementBar,
} from './announcement-bar';

function renderBar() {
  document.body.innerHTML = `<div data-announcement="chatgpt-app"><a href="/x">News</a><button type="button" aria-label="Dismiss announcement" ${ANNOUNCEMENT_CLOSE_ATTRIBUTE}></button></div>`;
  const bar = document.querySelector<HTMLElement>('[data-announcement]');
  if (!bar) throw new Error('bar missing');
  return mountAnnouncementBar(bar);
}

afterEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  delete document.documentElement.dataset.announcementDismissed;
});

describe('announcement bar', () => {
  it('stays until closed, then removes itself and remembers which announcement was closed', async () => {
    renderBar();
    expect(screen.getByRole('link', { name: 'News' })).toBeInTheDocument();
    expect(localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss announcement' }));

    expect(screen.queryByRole('link', { name: 'News' })).toBeNull();
    expect(localStorage.getItem(ANNOUNCEMENT_STORAGE_KEY)).toBe('chatgpt-app');
    expect(document.documentElement.dataset.announcementDismissed).toBe('chatgpt-app');
  });
});
