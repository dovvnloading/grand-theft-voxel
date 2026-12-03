const situations = {
  horn: 'A car horn nearby', rain: 'Steady rain', queue: 'In line', company: 'A friend within earshot',
  wreck: 'A damaged car slows down', break: 'On a work break', counter: 'At the service window',
  snow: 'Snow underfoot', browse: 'Browsing a stall', sprint: 'Mara runs past', sneak: 'Mara crouch-walks past',
  sell: 'Working a stall', fog: 'Harbor fog', serve: 'Working the counter or door', radio: 'Music from a stopped car',
  busker: 'The busker is playing',
};
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const districtName = id => id.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(' ');

export function sidewalkSheet(results, cast, book) {
  const sections = results.map(scene => {
    const district = districtName(scene.district);
    const rows = book.filter(take => cast.find(person => person.key === take.key)?.district === scene.district).map(take => {
      const person = cast.find(person => person.key === take.key);
      return `<tr><td>${escape(situations[take.when])}</td><td><a class="take" href="../${escape(take.key)}.ogg">${escape(take.text)}</a><small>${escape(person.voice)}</small></td></tr>`;
    }).join('\n');
    return `<section id="${scene.district}">
      <h2>${district}</h2>
      <figure>
        <img loading="lazy" width="1280" height="720" src="${scene.key}.jpg" alt="${district} as seen from the in-game player camera">
        <figcaption>Game mix &middot; ${escape(situations[scene.when])}<br>&ldquo;${escape(scene.text)}&rdquo;</figcaption>
        <audio controls preload="none" src="${scene.key}-mix.ogg" aria-label="${district} in-game recording"></audio>
      </figure>
      <table><thead><tr><th>When</th><th>Recorded line</th></tr></thead><tbody>${rows}</tbody></table>
    </section>`;
  }).join('\n');
  const navigation = results.map(scene => `<a href="#${scene.district}">${districtName(scene.district)}</a>`).join(' ');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vesper Bay &middot; Sidewalk voices</title><style>
:root { color-scheme: dark; font-family: Barlow, "Segoe UI", sans-serif; color: #eee9df; background: #171a1b }
* { box-sizing: border-box } body { max-width: 56rem; margin: auto; padding: 2rem 1.1rem 5rem }
header { border-top: 4px solid #d35d47 } h1,h2 { letter-spacing: -.035em }
h1 { font-size: clamp(2.2rem,7vw,4rem); line-height: 1.02; margin: 1.25rem 0 .5rem }
header p,small,figcaption { color: #bdc2b9 } nav { display: flex; gap: .6rem 1rem; flex-wrap: wrap; margin: 1.5rem 0 }
a { color: #efd899; text-underline-offset: .18em } section { border-top: 1px solid #4c504e; margin-top: 2.3rem }
h2 { font-size: 2rem } figure { margin: 0 } figure img { display: block; width: 100%; height: auto; background: #101213 }
figcaption,small { font-size: .9rem } figcaption { margin: .6rem 0; line-height: 1.5 }
table { border-collapse: collapse; width: 100%; margin-top: 1rem }
th,td { text-align: left; vertical-align: top; padding: .75rem .35rem; border-bottom: 1px solid #393e3d }
td:first-child { width: 31%; color: #c7ccc5 } small { display: block; margin-top: .25rem }
aside { position: sticky; bottom: 0; background: #24292a; padding: .6rem; border: 1px solid #64695e }
aside p { margin: .1rem 0 .4rem } audio { display: block; width: 100%; height: 2rem } :focus-visible { outline: 3px solid #ffc885 }
</style></head><body>
<header><h1>Vesper Bay sidewalk voices</h1><p>${book.length} pedestrians &middot; ${Object.keys(situations).length} situations &middot; Six districts</p></header>
<nav aria-label="Districts">${navigation}</nav>${sections}
<aside hidden><p aria-live="polite"></p><audio controls preload="none" aria-label="Selected voice line"></audio></aside>
<script>
const tray = document.querySelector('aside');
const player = tray.querySelector('audio');
document.addEventListener('click', event => {
  const link = event.target.closest('a.take');
  if (!link || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  tray.hidden = false;
  tray.querySelector('p').textContent = link.textContent;
  player.src = link.href;
  player.play().catch(() => {});
});
document.addEventListener('play', event => {
  for (const item of document.querySelectorAll('audio')) if (item !== event.target && !item.paused) item.pause();
}, true);
</script></body></html>`;
}
