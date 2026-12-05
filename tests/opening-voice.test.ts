import { PEOPLE_DIALOGUE } from '../game/people-like-us';
import { palaceLines } from '../game/core/palace-witness.ts';
import { SIREN_DIALOGUE } from '../game/siren-test';
import { M03_DIALOGUE } from '../game/m03-content';
import { M05_DIALOGUE } from '../game/m05-content';
import { CAMPAIGN_DIALOGUE } from '../game/campaign-content';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dialogueFile, dockExcerpt, shelterExcerpt, SCENE_TIMES, type OpeningScene } from '../game/prologue-cues';
import highWater from '../game/high-water-dialogue.json';
import actV from '../game/act-v-dialogue.json';
import actVTimes from '../game/act-v-times.json';
import actVI from '../game/act-vi-dialogue.json';
import endingDialogue from '../game/finale-dialogue.json';
import { isRateCue, rateLine } from '../game/retaliation-rate';
import { EVENT_DIALOGUE, MISSION_BEATS } from '../game/content';
import { OpeningVoicePlayer } from '../game/opening-voice';

test('each spoken opening turn has a cue in the corresponding shipped Opus recording', () => {
  for (const key of Object.keys({...M03_DIALOGUE, ...SIREN_DIALOGUE, ...M05_DIALOGUE, ...PEOPLE_DIALOGUE})) assert.ok(Object.hasOwn(SCENE_TIMES, key), key);
  const recorded = [...Object.values(highWater).flat(), ...Object.values(actV).flat(), ...Object.values(actVI).flat(), ...Object.values(endingDialogue).flat()];
  for (const [scene, times] of Object.entries(SCENE_TIMES)) {
    const shelter = shelterExcerpt(scene);
    const regionalTurns = recorded.filter(([key, , , text, start]) => {
      if (shelter) return key === 'av6_shelter' && Number(start) >= shelter.start && Number(start) < shelter.end;
      if (scene === 'av_playback') return key === 'av_statement' && text === 'I took money to sign a piece of paper I knew was wrong.';
      return key === scene;
    }).map(([, speaker]) => ({ speaker: String(speaker) }));
    const lines = isRateCue(scene) ? [rateLine(scene)] : Object.hasOwn(MISSION_BEATS, scene)
      ? MISSION_BEATS[scene as keyof typeof MISSION_BEATS].dialogue : PEOPLE_DIALOGUE[scene] ?? CAMPAIGN_DIALOGUE[scene] ?? M03_DIALOGUE[scene] ?? SIREN_DIALOGUE[scene] ?? M05_DIALOGUE[scene] ?? EVENT_DIALOGUE[scene] ?? (scene === 'palace_player' ? palaceLines.player : scene === 'palace_bouncer' ? palaceLines.bouncer : regionalTurns);
    assert.ok(lines.length, `Missing dialogue for ${scene}`);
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
    const excerpt = dockExcerpt(scene) ?? shelter;
    if (excerpt) assert.ok(excerpt.start >= 0 && excerpt.end > excerpt.start && excerpt.end <= length + .002, scene);
    const duration = excerpt ? excerpt.end - excerpt.start : length;
    const end = times.at(-1)!;
    // Act V records the source cut; its loudness filter can finish on a 100 ms boundary.
    const paddedEnd = Object.hasOwn(actVTimes, scene) ? Math.ceil(end * 10) / 10 : end;
    assert.ok(Math.min(Math.abs(duration - end), Math.abs(duration - paddedEnd)) < .002, scene);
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

test('M11 streams one take and never crosses into the next speaker on a switch or resume', async t => {
  let finish!: (response: Response) => void;
  const fetchTake = t.mock.method(globalThis, 'fetch', () => new Promise<Response>(resolve => { finish = resolve; }));
  const starts: number[][] = [];
  const gain = { connect() {}, disconnect() {}, gain: { linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } };
  const decode = t.mock.fn(async () => ({ duration: 19.723 }));
  const ctx = {
    currentTime: 0, state: 'running', decodeAudioData: decode, createGain: () => gain,
    createBufferSource: () => ({ connect() {}, disconnect() {}, stop() {},
      start(_: number, offset: number, duration: number) { starts.push([offset, duration]); } }),
  };
  const player = new OpeningVoicePlayer(ctx as unknown as AudioContext, {} as AudioNode, false);
  player.prepareChapter('m11');
  player.play('m11_call', 0);
  player.play('m11_wide', 0);
  ctx.currentTime = 1.5;
  assert.equal(player.time, 0, 'a cold decoder preserves the first word of the active line');
  player.setPaused(true);
  finish(new Response(new Uint8Array(2)));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(starts, []);
  player.setPaused(false);
  ctx.currentTime += .4;
  player.setPaused(true);
  ctx.currentTime += 3;
  player.setPaused(false);
  player.play('m11_short', 0);
  const wide = dockExcerpt('m11_wide')!, short = dockExcerpt('m11_short')!;
  assert.equal(starts.length, 3);
  for (const [i, [offset, end]] of [[wide.start, wide.end], [wide.start + .4, wide.end], [short.start, short.end]].entries()) {
    assert.ok(Math.abs(starts[i][0] - offset) < .001);
    assert.ok(Math.abs(starts[i][0] + starts[i][1] - end) < .001);
  }
  assert.equal(fetchTake.mock.callCount(), 1);
  assert.equal(decode.mock.callCount(), 1);
  player.dispose();
});

test('a cold NO SCRIPT excerpt retains its first word instead of expiring while decoding', async t => {
  let finish!: (response: Response) => void;
  t.mock.method(globalThis, 'fetch', () => new Promise<Response>(resolve => { finish = resolve; }));
  const starts: number[] = [];
  const gain = { connect() {}, disconnect() {}, gain: { linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } };
  const ctx = {
    currentTime: 0, state: 'running', decodeAudioData: async () => ({ duration: 8.16 }), createGain: () => gain,
    createBufferSource: () => ({ connect() {}, disconnect() {}, stop() {}, start(_: number, offset: number) { starts.push(offset); } }),
  };
  const player = new OpeningVoicePlayer(ctx as unknown as AudioContext, {} as AudioNode, false);
  player.prepare('no-script-hx_pickup', 'audio/late-drop/hx-pickup.ogg');
  player.play('no-script-hx_pickup', 0);
  ctx.currentTime = 2;
  assert.equal(player.time, 0, 'the 1.415-second line still has its full cue after a slow initial decode');
  finish(new Response(new Uint8Array(2)));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(starts, [0]);
  ctx.currentTime += .4;
  assert.ok(Math.abs(player.time! - .4) < .001);
  player.dispose();
});

