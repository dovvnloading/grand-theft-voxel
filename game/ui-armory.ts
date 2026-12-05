import { menuHeading } from './ui-menu-print';
import { sign } from './ui-art';
import { AMMO, WEAPONS, WEAPON_AMMO, WEAPON_IDS, type WeaponId } from './arsenal';
import { supplyLead, weaponReleased, type SupplySite } from './supplies';
import type { GameState } from './core/types';
import { WeaponStudio } from './render/weapon-studio';

export const weaponImage = (id: WeaponId) => (import.meta.env?.BASE_URL ?? './') + 'armory/' + id + '.webp';
export const lockerHud = `<button class="loadout-hud" id="loadout-hud" data-action="armory" aria-label="Open weapon locker">
  ${sign('case', 'locker-sign')}<img id="loadout-image" alt="" hidden><span class="loadout-readout"><small><kbd id="locker-key">B</kbd> LOCKER</small><b id="loadout-name">Holstered</b></span>
  <span class="loadout-count" id="loadout-count" title="Loaded / reserve ammunition"></span><i id="loadout-progress"></i></button>`;
export const armoryDialog = `<section id="armory-screen" class="modal armory-panel" role="dialog" aria-modal="true" aria-labelledby="armory-title" hidden>
  ${menuHeading('locker', 'armory-title', 'Weapon locker', 'Rook &amp; Venn / Breakwater', 'Close weapon locker')}
  <div class="locker-layout"><nav class="locker-rack" aria-label="Select a weapon to inspect">
  ${WEAPON_IDS.map(
    (id, i) => `<button class="locker-row" data-action="inspect-weapon" data-value="${id}" aria-pressed="false">
    <kbd>${i + 1}</kbd><img src="${weaponImage(id)}" alt=""><span><b>${WEAPONS[id].name}</b><small>${WEAPONS[id].category}</small></span></button>`,
  ).join('')}
  </nav><article class="locker-inspection"><div class="locker-display">
    <div class="locker-object-title"><p id="locker-imprint"></p><h3 id="locker-name"></h3></div>
    <div class="locker-stage" id="locker-stage"></div>
    <div class="locker-turn"><button data-action="turn-left" aria-label="Rotate model left">${sign('left')}</button><span>DRAG TO ROTATE</span><button data-action="turn-right" aria-label="Rotate model right">${sign('right')}</button></div>
  </div><div class="locker-details"><div class="locker-metadata"><div><small>FINISH</small><b id="locker-finish"></b></div><div><small>MAGAZINE</small><b id="locker-capacity"></b></div><div><small id="locker-ammo-type">RESERVE</small><b id="locker-reserve"></b></div></div>
    <p id="locker-copy"></p><p id="locker-lead"></p><div class="locker-actions"><button class="locker-equip" data-action="equip-weapon" id="locker-equip"></button><button id="locker-route" class="locker-holster" data-action="supply-route">Mark on map</button><button class="locker-holster" data-action="holster">Holster</button></div>
  </div></article></div></section>`;

export class LockerView {
  selected: WeaponId = 'kingfisher';
  waypoint?: SupplySite;
  private studio?: WeaponStudio;
  private previewFailures = 0;
  constructor(private refs: Record<string, HTMLElement>) {}
  inspect(id: WeaponId, state: GameState): void {
    this.selected = id;
    const w = WEAPONS[id],
      r = this.refs;
    const a = state.arsenal, owned = a.owned.includes(id), released = weaponReleased(state, id);
    const ammo = WEAPON_AMMO[id], lead = supplyLead(state, id);
    for (const row of r['armory-screen'].querySelectorAll<HTMLElement>('[data-action="inspect-weapon"]')) {
      const slot = row.dataset.value as WeaponId;
      const status = state.safehouse.stowed.includes(slot) ? 'At Flat 4' : a.owned.includes(slot) ? 'Owned' : weaponReleased(state, slot) ? 'Available' : 'Locked';
      row.dataset.status = status;
      row.querySelector('small')!.textContent = WEAPONS[slot].category + ' · ' + status;
      row.setAttribute('aria-pressed', String(row.dataset.value === id));
    }
    r['locker-imprint'].textContent = w.imprint;
    r['locker-name'].textContent = w.name;
    r['locker-finish'].textContent = w.finish;
    r['locker-capacity'].textContent = owned ? `${a.loaded[id]} / ${w.capacity}` : String(w.capacity);
    r['locker-ammo-type'].textContent = AMMO[ammo].name.toUpperCase() + ' IN RESERVE';
    r['locker-reserve'].textContent = `${a.reserve[ammo]} / ${AMMO[ammo].cap}`;
    r['locker-copy'].textContent = w.description;
    r['locker-lead'].textContent = lead.text;
    r['locker-route'].hidden = !lead.site;
    r['locker-route'].textContent = lead.site && lead.site === this.waypoint ? 'Clear supply route' : owned ? 'Route to ammo' : 'Route to pickup';
    (r['locker-equip'] as HTMLButtonElement).disabled = !owned || state.safehouse.stowed.includes(id);
    r['locker-equip'].textContent = state.safehouse.stowed.includes(id) ? 'Stored at Flat 4' : !owned ? released ? 'Awaiting pickup' : 'Access locked' : id === a.equipped ? 'Back to the streets' : 'Equip ' + w.name + '';
    // The 3D preview is optional. A failed allocation or a lost context leaves a
    // static note and every locker control; it is recreated once on a later visit.
    if (this.previewFailures < 2) {
      try {
        if (!this.studio) { delete r['locker-stage'].dataset.unavailable; r['locker-stage'].textContent = ''; }
        this.studio ??= new WeaponStudio(r['locker-stage'], () => this.previewLost());
        this.studio.show(id);
      } catch { this.previewLost(); }
    }
  }
  private previewLost(): void {
    this.studio?.dispose(); this.studio = undefined; this.previewFailures++;
    const stage = this.refs['locker-stage'];
    stage.dataset.unavailable = 'true'; stage.textContent = '3D preview unavailable on this device.';
  }
  rotate(delta: number): void {
    this.studio?.rotate(delta);
  }
  dispose(): void {
    this.studio?.dispose(); this.studio = undefined;
  }
}
