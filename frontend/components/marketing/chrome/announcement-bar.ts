export const ANNOUNCEMENT = {
  id: 'chatgpt-app',
  href: 'https://chatgpt.com/plugins/plugin_asdk_app_6b04f8e29ee481919d3827248811c8f4?search=citeladder',
  text: 'CiteLadder is now an official ChatGPT app',
} as const;

export const ANNOUNCEMENT_STORAGE_KEY = 'citeladder:announcement-dismissed';
export const ANNOUNCEMENT_CLOSE_ATTRIBUTE = 'data-announcement-close';

export function mountAnnouncementBar(bar: HTMLElement): () => void {
  const id = bar.dataset.announcement;
  const close = bar.querySelector<HTMLButtonElement>(`[${ANNOUNCEMENT_CLOSE_ATTRIBUTE}]`);
  if (!id || !close) return () => {};
  const dismiss = () => {
    try {
      localStorage.setItem(ANNOUNCEMENT_STORAGE_KEY, id);
    } catch {}
    document.documentElement.dataset.announcementDismissed = id;
    bar.remove();
  };
  close.addEventListener('click', dismiss);
  return () => close.removeEventListener('click', dismiss);
}
