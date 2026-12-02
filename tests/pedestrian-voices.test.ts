import { createHash } from 'node:crypto';
import { encounterCast } from '../game/core/street-encounters.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import lines from '../game/pedestrian-dialogue.json' with { type: 'json' };
import { createCrowd } from '../game/core/crowd.ts';
import { districtAt } from '../game/city-content.ts';
import { CLUBGOER, DOORMAN } from '../game/core/palace-witness.ts';
import { WORLD } from '../game/world.ts';

test('each recorded extra has one original line, one distinct voice and one playable Opus file', () => {
  const crowd = new Map(createCrowd(WORLD).map(ped => [ped.id, ped]));
  for (const field of ['pedestrian', 'key', 'text', 'voiceId'] as const) {
    assert.equal(new Set(lines.map(row => row[field])).size, lines.length, field);
  }
  for (const row of lines) {
    const ped = crowd.get(row.pedestrian);
    assert.ok(ped, row.pedestrian);
    assert.equal(districtAt(ped.x, ped.z)?.id, row.district);
    assert.match(row.voiceId, /^[a-zA-Z0-9]{20}$/);
    const take = readFileSync(new URL('../public/audio/pedestrians/' + row.key + '.ogg', import.meta.url));
    assert.equal(take.subarray(0, 4).toString(), 'OggS');
    assert.ok(take.subarray(0, 256).includes(Buffer.from('OpusHead')), row.key);
  }
});

test('recorded roles retain their workplace and wardrobe role across city seeds', () => {
  const places = (seed: number) => createCrowd(WORLD, seed).filter(p => encounterCast.has(p.id))
    .map(({ id, x, z, role }) => ({ id, x, z, role }));
  const cast = places(1998);
  assert.equal(cast.length, lines.length);
  assert.deepEqual(places(47), cast);
  assert.deepEqual(cast.find(p => p.id === DOORMAN), { id: DOORMAN, x: 294, z: -575, role: 'stagehand' });
  assert.deepEqual(cast.find(p => p.id === CLUBGOER), { id: CLUBGOER, x: 299, z: -575, role: 'dancer' });
});

test('the encounter cast has four independently recorded Opus clips per returning voice', () => {
  const digests = new Set<string>();
  assert.equal(encounterCast.size, 48);
  for (const [id, profile] of encounterCast) {
    assert.ok(lines.some(line => line.pedestrian === id && line.key === profile.key));
    assert.equal(Object.keys(profile.lines).length, 4);
    for (const cue of Object.keys(profile.lines)) {
      const file = readFileSync(new URL('../public/audio/pedestrians/reactions/' + profile.key + '/' + cue + '.ogg', import.meta.url));
      assert.equal(file.subarray(0, 4).toString(), 'OggS');
      assert.ok(file.subarray(0, 256).includes(Buffer.from('OpusHead')));
      digests.add(createHash('sha256').update(file).digest('hex'));
    }
  }
  assert.equal(digests.size, 192);
});
