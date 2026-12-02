import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import lines from '../game/pedestrian-dialogue.json' with { type: 'json' };
import { createCrowd } from '../game/core/crowd.ts';
import { districtAt } from '../game/city-content.ts';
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
