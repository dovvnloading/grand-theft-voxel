import { interfaceArt, sign, type Sign } from './ui-art';

type Cover = 'console' | 'wheel' | 'chart' | 'gauges' | 'locker' | 'bag' | 'cabinet' | 'receiver' | 'open-doors' | 'dispatch' | 'second-shift' | 'ride-together' | 'saved-games' | 'crew-files';
type Page = { label: string; icon: Sign; content: string };

export function menuHeading(cover: Cover, titleId: string, title: string, imprint: string, closeLabel: string, action = 'close'): string {
  const art = interfaceArt('display/' + (cover === 'receiver' ? 'receiver.webp' : 'menus/' + cover + '.webp'));
  return `<header class="menu-mast">
    <img src="${art}" class="mast-art" alt="" loading="lazy">
    <div class="mast-type"><span class="mast-imprint">${imprint}</span><h2 id="${titleId}">${title}</h2></div>
    <button data-action="${action}" class="close-button ${action === 'arsenal-close' ? 'arsenal-close' : ''}" aria-label="${closeLabel}">${sign('close')}</button>
  </header>`;
}

export function indexedMenu(id: 'guide' | 'settings', title: string, heading: string, pages: Page[]): string {
  return `<section id="${id}-screen" class="modal indexed-menu ${id}-panel" role="dialog" aria-modal="true" aria-labelledby="${id}-title" hidden>
    <aside class="book-index">${heading}
      <nav aria-label="${title} sections">${pages.map((page, i) =>
        `<button type="button" data-menu-page aria-controls="${id}-page-${i}" aria-pressed="${i === 0}">${sign(page.icon)} ${page.label}</button>`).join('')}</nav>
    </aside>
    <div class="book-pages" ${id === 'guide' ? 'data-scroll-panel tabindex="0" aria-label="Field guide text"' : ''}>${pages.map((page, i) =>
      `<section class="book-page" id="${id}-page-${i}" aria-label="${page.label}" ${i ? 'hidden' : ''}>
        <h3 class="page-heading">${page.label}</h3>${page.content}</section>`).join('')}
    </div>
  </section>`;
}

export function openMenuPage(button: HTMLElement): void {
  const menu = button.closest<HTMLElement>('.indexed-menu');
  if (!menu) return;
  const id = button.getAttribute('aria-controls');
  for (const tab of menu.querySelectorAll('[data-menu-page]')) tab.setAttribute('aria-pressed', String(tab === button));
  for (const page of menu.querySelectorAll<HTMLElement>('.book-page')) page.hidden = page.id !== id;
  menu.querySelector('.book-pages')!.scrollTop = 0;
}
