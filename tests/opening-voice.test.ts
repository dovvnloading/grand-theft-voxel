import { PEOPLE_DIALOGUE } from '../game/people-like-us';
import { palaceLines } from '../game/core/palace-witness.ts';
import { SIREN_DIALOGUE } from '../game/siren-test';
import { M03_DIALOGUE } from '../game/m03-content';
import { M05_DIALOGUE } from '../game/m05-content';
import { CAMPAIGN_DIALOGUE } from '../game/campaign-content';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dialogueFile, SCENE_TIMES, type OpeningScene } from '../game/prologue-cues';
import { EVENT_DIALOGUE, MISSION_BEATS } from '../game/content';
import { OpeningVoicePlayer } from '../game/opening-voice';

test('each spoken opening turn has a cue in the corresponding shipped Opus recording', () => {
  for (const key of Object.keys({...M03_DIALOGUE, ...SIREN_DIALOGUE, ...M05_DIALOGUE, ...PEOPLE_DIALOGUE})) assert.ok(Object.hasOwn(SCENE_TIMES, key), key);
  for (const [scene, times] of Object.entries(SCENE_TIMES)) {
    const lines = Object.hasOwn(MISSION_BEATS, scene)
      ? MISSION_BEATS[scene as keyof typeof MISSION_BEATS].dialogue : PEOPLE_DIALOGUE[scene] ?? CAMPAIGN_DIALOGUE[scene] ?? M03_DIALOGUE[scene] ?? SIREN_DIALOGUE[scene] ?? M05_DIALOGUE[scene] ?? EVENT_DIALOGUE[scene] ?? (scene === 'palace_player' ? palaceLines.player : scene === 'palace_bouncer' ? palaceLines.bouncer : undefined)!;
    assert.equal(times.length - 1, lines.filter(line => !line.speaker.startsWith('PAGER')).length, scene);
    assert.equal(times[0], 0);
    assert.ok(times.slice(1).every((end, i) => end > times[i]));
    const ogg = readFileSync(new URL('../public/' + dialogueFile(scene as OpeningScene), import.meta.url));
    const head = ogg.indexOf('OpusHead');
    assert.ok(head >= 0);
    assert.equal(ogg[head + 9], 1, 'mono dialogue');
    const endPage = ogg.lastIndexOf('OggS');
    assert.ok(ogg[endPage + 5] & 4);
    const length = (Number(ogg.readBigUInt64LE(endPage + 6)) - ogg.readUInt16LE(head + 10)) / 48000;
    assert.ok(Math.abs(length - times.at(-1)!) < .002, scene);
  }
});

test('late decodes respect scene replacement, pause, resume and skip offsets', async t => {
  const loads = new Map<string, (value: Response) => void>();
  t.mock.method(globalThis, 'fetch', (url: string) => new Promise(resolve => loads.set(url.split('/').pop()!, resolve)));
  const starts: number[] = [];
  const gain = { connect() {}, disconnect() {}, gain: { linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } };
  const ctx = {
    currentTime: 0, state: 'running', decodeAudioData: async () => ({ duration: 20 }),
    createGain: () => gain,
    createBufferSource: () => ({ connect: () => gain, disconnect() {}, stop() {}, start(_: number, offset: number) { starts.push(offset); } }),
  };
  const player = new OpeningVoicePlayer(ctx as unknown as AudioContext, {} as AudioNode);
  const decode = async (scene: OpeningScene) => {
    loads.get(scene + '.ogg')!(new Response(new Uint8Array(2)));
    await new Promise(resolve => setImmediate(resolve));
  };
  player.play('delivery', 0);
  player.play('complete', 0);
  await decode('delivery');
  assert.deepEqual(starts, []);
  ctx.currentTime = .3;
  player.setPaused(true);
  await decode('complete');
  ctx.currentTime = 3;
  assert.equal(player.time, .3);
  player.setPaused(false);
  assert.ok(Math.abs(starts[0] - .3) < .0001);
  player.play('complete', 10.76);
  assert.equal(starts[1], 10.76);
  player.stop();
  assert.equal(player.time, undefined);
  player.dispose();
});

