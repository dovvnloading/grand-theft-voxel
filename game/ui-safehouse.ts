import { sign } from './ui-art';
import { weaponImage } from './ui-armory';
import { menuHeading } from './ui-menu-print';
import { WEAPONS as STREET, WEAPON_AMMO } from './arsenal';
import { WEAPON_CATEGORIES, WEAPON_CATALOG } from './weapon-catalog';
import { resolveVehicleModel } from './vehicle-catalog';
import type { GameState } from './core/types';
import { combatOwns } from './core/combat';

export const cabinetDialog = `<section id="cabinet-screen" class="modal cabinet-panel" role="dialog" aria-modal="true" aria-labelledby="cabinet-title" hidden>
  ${menuHeading('cabinet', 'cabinet-title', 'Steel cabinet', 'West Tenements / Flat 4', 'Close steel cabinet')}
  <div class="cabinet-tools"><label for="cabinet-filter">Equipment</label><select id="cabinet-filter"><option value="all">All equipment</option><option value="street">Street weapons</option>${WEAPON_CATEGORIES.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
  <div class="cabinet-columns"><section><h3>Carried <small id="carried-count"></small></h3><div id="carried-items" class="cabinet-items"></div></section><section><h3>In cabinet <small id="stowed-count"></small></h3><div id="stowed-items" class="cabinet-items"></div></section></div>
  <p id="cabinet-receipt" role="status" class="fine-print">Select an item to store or take it.</p>
</section>`;
export function renderCabinet(root: HTMLElement, s: GameState, focusItem?: string) {
  const category = root.querySelector<HTMLSelectElement>('#cabinet-filter')!.value;
  const rows = [
    ...s.arsenal.owned.map(id => ({ id, name: STREET[id].name, art: `<img src="${weaponImage(id)}" alt="" loading="lazy" decoding="async">`, kind: 'street', detail: s.arsenal.loaded[id]+' loaded · '+s.arsenal.reserve[WEAPON_AMMO[id]]+' shared reserve' })),
    ...WEAPON_CATALOG.filter(w => combatOwns(s.combat, w.id)).map(w => ({ id: w.id, name: w.name, art: sign(w.category), kind: w.category, detail: w.mode==='melee' ? 'Melee' : s.combat.ammo[w.id].magazine+' loaded · '+s.combat.ammo[w.id].reserve+' reserve' })),
  ].filter(r=>category==='all' || category===r.kind);
  for(const stored of [false,true]) {
    const prefix=stored?'stowed':'carried', list=root.querySelector<HTMLElement>('#'+prefix+'-items')!;
    const visible=rows.filter(item=>s.safehouse.stowed.includes(item.id)===stored);
    root.querySelector('#'+prefix+'-count')!.textContent=String(visible.length);
    list.innerHTML=visible.map(r=>`<button data-action="${stored?'cabinet-take':'cabinet-store'}" data-value="${r.id}" aria-label="${stored?'Take':'Store'} ${r.name}"><span class="cabinet-item-key"><i aria-hidden="true">${r.art}</i><span><strong>${r.name}</strong><small>${r.detail}</small></span></span><b>${stored?'Take':'Store'}</b></button>`).join('') || '<p>No equipment here.</p>';
  }
  if(focusItem) {
    const moved=root.querySelector<HTMLButtonElement>(`#cabinet-screen [data-value="${focusItem}"]`);
    root.querySelector('#cabinet-receipt')!.textContent=(moved?.querySelector('strong')?.textContent ?? 'Item')+(s.safehouse.stowed.some(id=>id===focusItem)?' is in the cabinet.':' is back in your inventory.');
    moved?.focus({preventScroll:true}); moved?.scrollIntoView({block:'nearest'});
  }
}
export function homeRecord(s: GameState): string {
  if(s.safehouse.stage==='keys') return 'Tess left both keys in the coffee tin behind Bell Auto.';
  const car=s.safehouse.garage;
  return 'West Tenements, across from Bell Auto. '+(car?'In the bay · '+resolveVehicleModel(car).name+' ('+Math.round(car.health)+'%).':'The garage bay is empty.')+' Cabinet · '+s.safehouse.stowed.length+' stored.';
}
