/** Recovery and the visitor atlas open before the graphics or audio engine. */
if (new URLSearchParams(location.search).get('saves') === '1') {
  const root = document.querySelector<HTMLElement>('#app')!;
  document.title = 'Rising Tides: Syndicate — Campaign Archive';
  root.innerHTML = '<main role="status" style="padding:2rem;font-family:system-ui;color:#edf0f5;background:#111c30;min-height:100vh"><p>RISING TIDES: SYNDICATE</p><h1>Opening Campaign Archive…</h1><p>Your campaign stays paused.</p></main>';
  void import('./archive-viewer').catch(error => {
    console.error('Campaign Archive initialization failed', error);
    root.innerHTML = '<main role="alert" style="padding:2rem;font-family:system-ui;color:#edf0f5;background:#111c30;min-height:100vh"><h1>The archive could not open.</h1><p>Your save data has not been changed. Check your connection and retry.</p><button type="button">Try again</button> <a href="./">Return to the game</a></main>';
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
