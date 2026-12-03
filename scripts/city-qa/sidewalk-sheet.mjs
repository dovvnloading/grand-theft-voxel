const situations = {
  horn:'A car horn nearby', rain:'Steady rain', queue:'In line', company:'A friend within earshot',
  wreck:'A damaged car slows down', break:'On a work break', counter:'At the service window',
  snow:'Snow underfoot', browse:'Browsing a stall', sprint:'Mara runs past', sneak:'Mara crouch-walks past',
  sell:'Working a stall', fog:'Harbor fog', serve:'Working the counter or door', radio:'Music from a stopped car',
  busker:'The busker is playing',
};
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const districtName = id => id.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');

// The recording sheet accompanies the exact clips exercised in the hosted game.
export function sidewalkSheet(results, cast, book) {
  const sections = results.map(scene => {
    const rows = book.filter(t=>cast.find(p=>p.key===t.key)?.district===scene.district).map(t=>{
      const person=cast.find(p=>p.key===t.key);
      return '<tr><td>'+escape(situations[t.when])+'</td><td><a class="take" href="../'+escape(t.key)+'.ogg">'+escape(t.text)+'</a><small>'+escape(person.voice)+'</small></td></tr>';
    }).join('');
    return '<section id="'+scene.district+'"><h2>'+districtName(scene.district)+'</h2><figure><video controls playsinline preload="none" poster="'+scene.key+'.jpg" src="'+scene.key+'.webm" aria-label="'+districtName(scene.district)+' gameplay and street mix"></video><figcaption>In the game · '+escape(situations[scene.when])+'</figcaption></figure><table><thead><tr><th>When</th><th>Recorded line</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
  }).join('');
  const nav=results.map(s=>'<a href="#'+s.district+'">'+districtName(s.district)+'</a>').join(' ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vesper Bay · Sidewalk voices</title><style>
:root{color-scheme:dark;font-family:Barlow,"Segoe UI",sans-serif;color:#eee9df;background:#171a1b}*{box-sizing:border-box}body{max-width:56rem;margin:auto;padding:2rem 1.1rem 5rem}header{border-top:4px solid #d35d47}h1,h2{letter-spacing:-.035em}h1{font-size:clamp(2.2rem,7vw,4rem);line-height:1.02;margin:1.25rem 0 .5rem}header p,small,figcaption{color:#bdc2b9}nav{display:flex;gap:.6rem 1rem;flex-wrap:wrap;margin:1.5rem 0}a{color:#efd899;text-underline-offset:.18em}section{border-top:1px solid #4c504e;margin-top:2.3rem}h2{font-size:2rem}figure{margin:0}video{display:block;width:100%;aspect-ratio:16/9;background:#101213}figcaption,small{font-size:.85rem}figcaption{margin:.55rem 0 1rem}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:.75rem .35rem;border-bottom:1px solid #393e3d}td:first-child{width:31%;color:#c7ccc5}small{display:block;margin-top:.25rem}aside{position:sticky;bottom:0;background:#24292a;padding:.6rem;border:1px solid #64695e}aside p{margin:.1rem 0 .4rem}audio{display:block;width:100%;height:2rem}:focus-visible{outline:3px solid #ffc885}
</style></head><body><header><h1>Vesper Bay sidewalk voices</h1><p>${book.length} pedestrians · ${Object.keys(situations).length} situations · Six districts</p></header><nav aria-label="Districts">${nav}</nav>${sections}<aside hidden><p aria-live="polite"></p><audio controls preload="none"></audio></aside><script>
const player=document.querySelector('audio'),tray=document.querySelector('aside');
document.addEventListener('click',event=>{const link=event.target.closest('a.take');if(!link||event.ctrlKey||event.metaKey)return;event.preventDefault();for(const v of document.querySelectorAll('video'))v.pause();tray.hidden=false;tray.querySelector('p').textContent=link.textContent;player.src=link.href;player.play().catch(()=>{});});
document.addEventListener('play',e=>{for(const item of document.querySelectorAll('video,audio'))if(item!==e.target&&!item.paused)item.pause();},true);
</script></body></html>`;
}
