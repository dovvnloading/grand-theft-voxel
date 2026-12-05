import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCityExplorationState } from '../game/core/chapter';
import { clearFootSegment } from '../game/core/foot-navigation';
import { partnerActor } from '../game/core/partner';
import { recordSuspectEvidence, snapshotSuspect } from '../game/core/police-identification';
import { captureCheckpoint, EMPTY_INPUT, FIXED_STEP, interact, partnerOrder, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { noScriptVenue, type NoScriptVenue } from '../game/no-script';
import { protagonistSwitchReason } from '../game/protagonists';
import { decodeArchive, encodeArchive, type ArchiveBundle } from '../game/save-archive';
import { WORLD } from '../game/world';

/** Generates independent review campaigns only. It never accesses browser
 * storage, edits a user save, or adds a developer entry point to the game. */
const directory = fileURLToPath(new URL('../docs/no-script-review/', import.meta.url));
const savedAt = Date.parse('2026-12-05T17:00:00Z');
const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

function frame(s: GameState, input: Partial<GameInput> = {}): void {
  stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
}
function placeOnFoot(s: GameState, at: Vec2, heading = 0): void {
  assert.ok(clearFootSegment(at, at, WORLD, .5), 'review footing must be physically clear');
  for (const car of s.vehicles) if (car.driver === 'player') car.driver = null;
  Object.assign(s.player, at, { heading, vehicleId: null, moving: false, sprinting: false });
}
function doorway(venue: NoScriptVenue, shared = false): GameState {
  const s = createCityExplorationState(WORLD);
  placeOnFoot(s, { x: venue.entrance.x, z: venue.entrance.z + 1.1 });
  // Stage the independent visit's meeting point before using the ordinary invite
  // and USE flows. Enrollment creates the real actor and its persistence record.
  if (shared) {
    s.protagonists.poses.kian = { x: s.player.x + 1.9, z: s.player.z, heading: 0, health: 100, vehicleId: null };
    const invitation = partnerOrder(s, WORLD, 'invite');
    assert.ok(invitation.ok, invitation.message);
    interact(s, WORLD);
    assert.equal(s.partner?.phase, 'together');
    assert.ok(partnerActor(s), 'the inactive lead must be a physical actor');
    const hold = partnerOrder(s, WORLD, 'hold'); assert.ok(hold.ok, hold.message);
  }
  frame(s); captureCheckpoint(s, WORLD);
  assert.equal(s.noScript?.active, null);
  return s;
}

function knownVehicleEscape(): GameState {
  const venue = noScriptVenue('vale-row')!, s = doorway(venue, true);
  placeOnFoot(s, venue.loot[1].interaction);
  s.combat.equipped = 'sidearm'; frame(s, { command: true }); s.combat.equipped = 'unarmed'; frame(s);
  assert.ok(s.noScript?.active, 'the normal contextual demand starts the encounter');
  assert.deepEqual(s.noScript.active.participants, ['mara', 'kian']);
  interact(s, WORLD);
  assert.equal(s.noScript.active.carried, venue.loot[1].value);
  placeOnFoot(s, venue.escape);
  // Advance the actual alarm. The checkpoint keeps both leads close enough that
  // an import cannot complete the escape or settle the goods automatically.
  for (let i = 0; i < Math.ceil((venue.reportDelay + .5) / FIXED_STEP); i++) frame(s);
  assert.equal(s.noScript.active.report, 'reported');
  assert.notEqual(s.wanted.phase, 'clear');
  const car = s.vehicles.filter(candidate => candidate.role === 'parked' && candidate.health > 0)
    .sort((a, b) => gap(a, venue.center) - gap(b, venue.center))[0];
  assert.ok(car, 'the review needs an existing street vehicle');
  // Author one historical, observed use of a real car. Production observation
  // and evidence APIs supply its identity; the current return to foot was unseen.
  const vehicleId = s.player.vehicleId;
  s.player.vehicleId = car.id;
  const seen = snapshotSuspect(s);
  s.player.vehicleId = vehicleId;
  recordSuspectEvidence(s, seen, 'police');
  s.wanted.lastKnown = point(seen.at); s.wanted.sightedAt = seen.observedAt;
  assert.equal(protagonistSwitchReason(s), null, 'a shared incident allows the physical handoff');
  captureCheckpoint(s, WORLD);
  assert.ok(s.noScript.active.evidence?.identity?.knownVehicleIds.includes(car.id));
  return s;
}

function writeFixture(file: string, name: string, state: GameState): void {
  captureCheckpoint(state, WORLD);
  const bundle: ArchiveBundle = { format: 'rising-tides-campaign', version: 1, name, savedAt,
    campaign: serializeSave(state), ferry: null, freeRoam: null, activeMode: 'campaign', endings: [] };
  const encoded = encodeArchive(bundle);
  const decoded = decodeArchive(encoded, WORLD);
  const resumed = restoreSave(decoded.campaign, WORLD);
  assert.equal(resumed.city.freeRoam, true);
  assert.equal(resumed.noScript?.active?.id, state.noScript?.active?.id);
  if (state.partner?.phase === 'together') {
    assert.equal(resumed.partner?.phase, 'together');
    const actor = partnerActor(resumed); assert.ok(actor);
    assert.equal(actor.id, 'partner-kian');
    assert.deepEqual(point(actor), point(partnerActor(state)!));
  }
  if (state.noScript?.active) {
    assert.equal(resumed.noScript?.active?.carried, state.noScript.active.carried);
    assert.deepEqual(resumed.wanted.identity?.knownVehicleIds, state.wanted.identity?.knownVehicleIds);
    assert.deepEqual(resumed.wanted.lastKnown, state.wanted.lastKnown);
    assert.equal(protagonistSwitchReason(resumed), null);
  }
  writeFileSync(new URL(file, new URL('../docs/no-script-review/', import.meta.url)), encoded + '\n');
  console.log(`${file}: validated archive and full restore (${Buffer.byteLength(encoded)} bytes)`);
}

mkdirSync(directory, { recursive: true });
writeFixture('second-shift-doorway.gtvsave', 'NO SCRIPT review · Second Shift doorway', doorway(noScriptVenue('second-shift')!));
writeFixture('vale-row-partner-ready.gtvsave', 'NO SCRIPT review · Vale & Row together', doorway(noScriptVenue('vale-row')!, true));
writeFixture('vale-row-known-car-escape.gtvsave', 'NO SCRIPT review · Shared escape and evidence', knownVehicleEscape());
