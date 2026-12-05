import { clothingOutfit } from '../clothing-catalog';
import { CLOTHING_STORES, clothingStore, type ClothingStore } from '../clothing-stores';
import { activeProtagonist } from '../protagonists';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { hasCombatStatus } from './combat';
import { clearFootSegment } from './foot-navigation';
import { holdupServiceReason } from './holdups';
import type { GameState, WorldDefinition } from './types';

export type ClothingAction = 'buy' | 'equip';
export interface ClothingOffer { allowed: boolean; reason: string; price: number; label: string }
export interface ClothingPurchaseResult { ok: boolean; message: string; cost?: number }
export const CLOTHING_REACH = 3.8;
const money = (value: number) => '$' + value.toLocaleString('en-US');
const denied = (reason: string, label = 'Unavailable', price = 0): ClothingOffer => ({ allowed: false, reason, price, label });
// Browsing follows the player through the actual shop, including the fitting alcove.
const interactionPoints = (store: ClothingStore) => [store.position, store.counter, store.fittingRoom];

export function clothingOwned(state: GameState, id: string): boolean {
  return !!clothingOutfit(id) && state.wardrobe.owned.includes(id);
}

/** Selection is only a fitting-room preview. This quote never changes money or clothing. */
export function clothingOffer(state: GameState, storeId: string, outfitId: string, action: ClothingAction): ClothingOffer {
  const store = clothingStore(storeId), outfit = clothingOutfit(outfitId);
  if (!store || !outfit || action !== 'buy' && action !== 'equip') return denied('Select a look from this store.');
  const owned = clothingOwned(state, outfit.id);
  if (action === 'equip') {
    if (!owned) return denied('Purchase this look before wearing it.', 'Purchase required');
    if (state.wardrobe.equipped[activeProtagonist(state)] === outfit.id) return denied('You are already wearing this look.', 'Wearing');
    return { allowed: true, reason: '', price: 0, label: 'Wear outfit' };
  }
  if (owned) return denied('This look is already in your wardrobe. You can wear it at no charge.', 'Owned');
  if (outfit.storeId !== store.id) return denied('This look is stocked at its own clothing store.', 'Different collection');
  if (!Number.isFinite(state.player.cash) || state.player.cash < 0) return denied('Your cash balance is unavailable.');
  if (state.player.cash < outfit.price) return denied(`You need ${money(outfit.price - state.player.cash)} more for this look.`, 'Not enough cash', outfit.price);
  return { allowed: true, reason: '', price: outfit.price, label: 'Purchase & wear' };
}

export function clothingAccessReason(state: GameState, store: ClothingStore): string | null {
  if (state.noScript?.active) return 'Service is suspended while the confrontation is unresolved.';
  if ((state.noScript?.records[store.id]?.cooldownUntil ?? 0) > state.time)
    return 'The shop is recovering from the robbery. Come back after it reopens.';
  const holdup = holdupServiceReason(state, `clothing:${store.id}`); if (holdup) return holdup;
  if (!clothingStore(store.id)) return 'This clothing store is unavailable.';
  if (state.yard || state.recoveryTimer > 0 || state.player.health <= 0) return 'Wait until recovery is complete before shopping.';
  if (state.player.vehicleId) return 'Park and visit the fitting room on foot.';
  if (state.safehouse.inside) return 'Step outside and visit a clothing store.';
  if (state.wanted.phase !== 'clear') return 'Lose the police before shopping. A new outfit does not clear a pursuit.';
  if (state.city.active || !cityCanStart(state) || crimePlayerBusy(state)) return 'Finish or leave your current assignment before shopping.';
  if (hasCombatStatus(state, 'player', 'burn') || hasCombatStatus(state, 'player', 'stun')) return 'Wait until you are out of danger before trying on clothes.';
  if (!interactionPoints(store).some(point => Math.hypot(state.player.x - point.x, state.player.z - point.z) <= CLOTHING_REACH))
    return 'Visit this store on foot to use its fitting room.';
  return null;
}

/** Return a reachable shop even when service is refused, so its doorway can explain why. */
export function nearbyClothingStore(state: GameState, world: WorldDefinition): ClothingStore | undefined {
  if (state.player.vehicleId || state.safehouse.inside || state.yard || state.player.health <= 0 || state.recoveryTimer > 0) return;
  return CLOTHING_STORES.find(store => interactionPoints(store).some(point =>
    Math.hypot(state.player.x - point.x, state.player.z - point.z) <= CLOTHING_REACH
    && clearFootSegment(state.player, point, world, .12)));
}

/** The simulation wrapper owns physical line-of-sight and checkpoint capture. */
export function purchaseClothing(state: GameState, storeId: string, outfitId: string, action: ClothingAction): ClothingPurchaseResult {
  const store = clothingStore(storeId), outfit = clothingOutfit(outfitId);
  if (!store || !outfit) return { ok: false, message: 'Select a look from this store.' };
  const access = clothingAccessReason(state, store);
  if (access) return { ok: false, message: access };
  const offer = clothingOffer(state, storeId, outfitId, action);
  if (!offer.allowed) return { ok: false, message: offer.reason };
  const protagonist = activeProtagonist(state);
  // No mutation occurs before the complete offer and access have been accepted.
  if (action === 'buy') {
    state.player.cash -= offer.price;
    state.wardrobe.owned.push(outfit.id);
  }
  state.wardrobe.equipped[protagonist] = outfit.id;
  state.wardrobe.revision++;
  const wearer = protagonist === 'mara' ? 'Mara' : 'Kian';
  return { ok: true, cost: offer.price, message: action === 'buy'
    ? `${outfit.name} purchased for ${money(offer.price)}. ${wearer} is wearing it. This look is now in both wardrobes.`
    : `${wearer} is wearing ${outfit.id === 'original' ? 'their original clothes' : outfit.name}. No charge.` };
}
