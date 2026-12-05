import openingStyle from './save-opening.css?inline';

const query = new URLSearchParams(location.search);
const view = query.get('saves') === '1' ? 'saves' : query.get('atlas') === '1' ? 'atlas' : 'game';
const root = document.querySelector<HTMLElement>('#app')!;
const editions = {
  saves: { art: 'saved-games', imprint: 'Vesper Bay / Saved games', opening: 'Opening saved games…', failure: 'Saved games could not open.', help: 'Your saves are safe. Check your connection and try again.' },
  atlas: { art: 'chart', imprint: 'Vesper Survey &amp; Travel', opening: 'Opening the visitor atlas…', failure: 'The atlas could not open.', help: 'Check your connection and try loading the map again.' },
  game: { art: 'roadside', imprint: 'Rising Tides / Vesper Bay', opening: 'Opening Vesper Bay…', failure: 'The city couldn’t open.', help: 'Check your connection and try again. You can also open your saved games or the visitor atlas.' },
} as const;

// Keep the recovery links, type and masthead independent of each viewer's application chunk.
function opening(failed = false): void {
  const edition = editions[view];
  root.innerHTML = `<style>${openingStyle}</style><main class="viewer-opening ${view === 'saves' ? 'save-opening' : view === 'atlas' ? 'atlas-viewer-' + (failed ? 'error' : 'loading') : ''}" role="${failed ? 'alert' : 'status'}">
    <div class="viewer-opening-card"><header><img class="opening-art" src="${import.meta.env.BASE_URL}interface/display/menus/${edition.art}.webp" alt=""><img class="opening-seal" src="${import.meta.env.BASE_URL}interface/display/harbor.png" alt=""><span>${edition.imprint}</span></header>
      <section><h1>${failed ? edition.failure : edition.opening}</h1>${failed ? `<p>${edition.help}</p><nav><button type="button">Try again</button>${view === 'game' ? '<a href="?saves=1">Saved games</a><a href="?atlas=1">Visitor atlas</a>' : '<a href="./" data-return>Return to the game</a>'}</nav>` : ''}</section></div></main>`;
  if (!failed) return;
  root.querySelector('button')!.addEventListener('click', () => location.reload());
  if (view === 'atlas') {
    const game = new URL(location.href); game.searchParams.delete('atlas'); game.hash = '';
    root.querySelector<HTMLAnchorElement>('[data-return]')!.href = game.href;
  }
}

if (view !== 'game') document.title = 'Rising Tides: Syndicate — ' + (view === 'saves' ? 'Saved games' : 'Visitor atlas');
opening();
const application = view === 'saves' ? import('./archive-viewer') : view === 'atlas' ? import('./atlas-viewer') : import('./main');
void application.catch(error => {
  console.error('Vesper Bay initialization failed', error);
  root.classList.remove('archive-standalone', 'atlas-viewer');
  opening(true);
});
