import saveOpeningStyle from './save-opening.css?inline';

/** Recovery and the visitor atlas open before the graphics or audio engine. */
if (new URLSearchParams(location.search).get('saves') === '1') {
  const root = document.querySelector<HTMLElement>('#app')!;
  document.title = 'Rising Tides: Syndicate — Saved games';
  // This shell is bundled into the boot entry so the retry link works even if the viewer chunk fails.
  const opening = (failed = false) => `<style>${saveOpeningStyle}</style><main class="save-opening" role="${failed ? 'alert' : 'status'}">
    <div class="save-opening-card"><header><img src="${import.meta.env.BASE_URL}interface/display/menus/saved-games.webp" alt=""><span>Vesper Bay / Saved games</span></header>
    <section><h1>${failed ? 'Saved games could not open.' : 'Opening saved games…'}</h1>${failed ? '<p>Your saves are safe. Check your connection and try again.</p><nav><button type="button">Try again</button><a href="./">Return to the game</a></nav>' : ''}</section></div></main>`;
  root.innerHTML = opening();
  void import('./archive-viewer').catch(error => {
    console.error('Saved games initialization failed', error);
    root.classList.remove('archive-standalone');
    root.innerHTML = opening(true);
    root.querySelector('button')!.addEventListener('click', () => location.reload());
  });
} else if (new URLSearchParams(location.search).get('atlas') === '1') {
  const root = document.querySelector<HTMLElement>('#app')!;
  document.title = 'Rising Tides: Syndicate — Visitor atlas';
  root.classList.add('atlas-viewer');
  root.innerHTML = '<main class="atlas-viewer-loading" role="status"><span>VESPER SURVEY & TRAVEL</span><h1>Opening the visitor atlas…</h1><p>Public city destinations, in a map you can explore.</p></main>';
  void import('./atlas-viewer').catch(error => {
    console.error('Visitor atlas initialization failed', error);
    root.innerHTML = '<main class="atlas-viewer-error" role="alert"><span>VESPER SURVEY & TRAVEL</span><h1>The atlas could not open.</h1><p>Check your connection and try loading the map again.</p><button type="button">Try again</button><a>Open the game</a></main>';
    root.querySelector('button')!.addEventListener('click', () => location.reload());
    const game = new URL(location.href); game.searchParams.delete('atlas'); game.hash = '';
    root.querySelector<HTMLAnchorElement>('a')!.href = game.href;
  });
} else {
  void import('./main');
}

export {};
