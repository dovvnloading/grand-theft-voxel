import { createRetaliationChapter } from '../../game/core/chapter';
import { BEATS, BEAT_ORDER, SITES, freshHighWater, poolId, type Beat } from '../../game/high-water';
import { WORLD } from '../../game/world';
import { captureCheckpoint } from '../../game/core/simulation';
import { restoreSave, serializeSave } from '../../game/core/save';
import { HIGH_WATER_REVIEW_PREFIX, storeCheckpoint } from '../../game/storage';
import { vehicleDefinition } from '../../game/vehicle-catalog';

if (!import.meta.env.DEV || !['localhost', '127.0.0.1'].includes(location.hostname))
  throw Error('Use a local development server.');
const select = document.querySelector('select')!;
for (const b of BEAT_ORDER) select.add(new Option(BEATS[b].mission + ' · ' + BEATS[b].title, b));
document.querySelector('button')!.onclick = () => {
  const b = select.value as Beat,
    def = BEATS[b],
    s = createRetaliationChapter(WORLD);
  Object.assign(s.retaliation!, {
    stage: 'done',
    gate: 'south',
    lane: 'wide',
    share: 'wages',
    handedBack: true,
  });
  s.rewardLedger.push('m11_pay');
  const q = (s.highWater = { ...freshHighWater(), beat: b } as ReturnType<typeof freshHighWater>);
  const site = SITES[def.site],
    v = s.vehicles.find((c) => c.id === 'starter')!;
  const driving = ['pickup', 'park', 'drive', 'return', 'escape', 'chase'].includes(def.mode);
  Object.assign(v, {
    x: site.x + 1,
    z: site.z + (driving ? 7 : 8),
    heading: 0,
    driver: driving ? 'player' : null,
  });
  Object.assign(s.player, {
    x: driving ? v.x : site.x,
    z: driving ? v.z : site.z + 2.6,
    heading: 0,
    vehicleId: driving ? v.id : null,
  });
  if (
    [
      'shutters',
      'hall',
      'host',
      'meal',
      'bonds',
      'offer',
      'depart',
      'cordon',
      'clear',
      'reva',
      'waterfront',
      'wages',
    ].includes(b)
  )
    q.ride = v.id;
  if (['phone', 'signature', 'commute'].includes(b)) {
    const model = vehicleDefinition('dispatch-pool-89')!;
    const at = b === 'commute' ? v : SITES.motor;
    const pool = {
      ...v,
      id: poolId,
      modelId: model.id,
      kind: model.kind,
      x: at.x,
      z: at.z,
      driver: b === 'commute' ? ('player' as const) : null,
      role: 'mission' as const,
    };
    v.driver = null;
    s.vehicles.push(pool);
    q.ride = pool.id;
    if (b === 'commute') s.player.vehicleId = pool.id;
  }
  if (b === 'case') q.kitAt = { ...SITES.getaway };
  captureCheckpoint(s, WORLD);
  restoreSave(serializeSave(s), WORLD);
  storeCheckpoint(localStorage, s, WORLD, HIGH_WATER_REVIEW_PREFIX);
  location.assign('/?review=high-water-mix');
};
