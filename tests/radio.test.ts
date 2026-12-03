import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { availableStations, PUBLIC_NUISANCE, RADIO_STATIONS } from '../game/radio-content';
import { onAir, RadioSchedule, type RadioFrame } from '../game/radio';

const blue = RADIO_STATIONS[0];
const saint = RADIO_STATIONS[1];
const library = { 'mus-bh-01': 45, 'mus-bh-02': 60, 'mus-sf-01': 140, 'vo-bh-01-2': 7, 'radio-tune': .24 };
const frame: RadioFrame = { dt: 0, station: blue, volume: .5, enabled: true, paused: false, inVehicle: true, priority: false, district: 'breakwater' };

test('all five presets are available for city driving and missing tracks stay out of the playback queue', () => {
  assert.equal(availableStations(true).length, 5);
  assert.equal(availableStations(false).some(station => station.id === 'dead-air'), false);
  assert.deepEqual(onAir(blue, library, 38), { id: 'mus-bh-02', title: 'Your Change on the Counter', duration: 60, offset: 5 });
  assert.equal(onAir(blue, library, 93)?.offset, 0);
  assert.equal(onAir(blue, {}, 7), undefined);
});

test('a radio break waits for clear driving and stays out of mission dialogue', () => {
  const radio = new RadioSchedule(2);
  const duringPursuit = radio.update({ ...frame, dt: 15, priority: true }, library);
  assert.equal(duringPursuit.caption, undefined);
  assert.ok(duringPursuit.level < frame.volume);
  const underScore = radio.update({ ...frame, dt: .1, score: true }, library);
  assert.equal(underScore.level, duringPursuit.level);
  assert.equal(underScore.caption, undefined);
  assert.equal(underScore.secondary, undefined);
  assert.equal(underScore.track?.id, duringPursuit.track?.id);
  const localBreak = radio.update({ ...frame, dt: .1 }, library);
  assert.equal(localBreak.secondary?.id, 'vo-bh-01-2');
  assert.match(localBreak.caption ?? '', /Mercer/);
  assert.ok(localBreak.level < frame.volume);
  const onFoot = radio.update({ ...frame, dt: 3, inVehicle: false }, library);
  assert.equal(onFoot.level, 0);
  assert.equal(onFoot.caption, undefined);
  assert.equal(radio.update({ ...frame, dt: 250 }, library).caption, undefined);
});

test('the dial shares airtime across stations and freezes when paused', () => {
  const radio = new RadioSchedule();
  radio.update({ ...frame, dt: 8 }, library);
  const paused = radio.update({ ...frame, dt: 100, paused: true }, library);
  assert.equal(radio.clock, 8);
  assert.equal(paused.level, 0);
  const tuning = radio.update({ ...frame, station: saint, dt: .1 }, library);
  assert.equal(tuning.secondary?.id, 'radio-tune');
  assert.equal(tuning.level, 0);
  const locked = radio.update({ ...frame, station: saint, dt: .2 }, library);
  assert.equal(locked.track?.id, 'mus-sf-01');
  assert.equal(locked.track?.offset.toFixed(1), '35.3');
  assert.equal(locked.level, frame.volume);
});

test('Dead Air plays the full show before each rotating record', () => {
  const deadAir = RADIO_STATIONS[4];
  const recordings = Object.fromEntries([...PUBLIC_NUISANCE, ...deadAir.tracks].map(([id]) => [id, 10]));
  const spokenDuration = PUBLIC_NUISANCE.length * 10;
  const broadcastSlot = spokenDuration + 10;
  for (const [recordIndex, [recordId]] of deadAir.tracks.entries()) {
    const episodeStart = recordIndex * broadcastSlot;
    for (const [sceneIndex, [id, title]] of PUBLIC_NUISANCE.entries()) {
      assert.deepEqual(onAir(deadAir, recordings, episodeStart + sceneIndex * 10 + 3), {
        id, title, duration: 10, offset: 3, spoken: true,
      });
    }
    assert.equal(onAir(deadAir, recordings, episodeStart + spokenDuration)?.id, recordId);
  }
  assert.equal(onAir(deadAir, recordings, broadcastSlot * deadAir.tracks.length)?.id, 'da-pn-open');
  assert.equal(onAir(deadAir, { ...recordings, 'da-pn-open': 0 }, 0)?.id, 'mus-da-04');
});

test('Dead Air leaves its callers in order and ducks the broadcast for priority audio', () => {
  const deadAir = RADIO_STATIONS[4];
  const recordings = { 'id-dead-air': 1.5, ...Object.fromEntries(PUBLIC_NUISANCE.map(([id]) => [id, 10])) };
  const radio = new RadioSchedule();
  const talking = { ...frame, station: deadAir, district: 'low-ward' as const };
  assert.equal(radio.update({ ...talking, dt: 9 }, recordings).track?.id, 'da-pn-open');
  const duringScene = radio.update({ ...talking, dt: 16 }, recordings);
  assert.equal(duringScene.track?.id, 'da-pn-pressure');
  assert.equal(duringScene.level, talking.volume);
  assert.equal(duringScene.secondary, undefined);
  assert.equal(duringScene.caption, undefined);
  const duringPursuit = radio.update({ ...talking, dt: 1, priority: true }, recordings);
  assert.equal(duringPursuit.track?.offset, 6);
  assert.equal(duringPursuit.level, talking.volume * .33);
  const firstCalls = new Set(['da-pn-pressure', 'da-pn-parking', 'da-pn-lost', 'da-pn-adjustment', 'da-pn-quarters']);
  assert.deepEqual(PUBLIC_NUISANCE.map(([id]) => id).filter(id => firstCalls.has(id)), [...firstCalls]);
});

test('every shipped preset rotates through at least five playable songs', () => {
  const release = new URL('../public/radio/', import.meta.url);
  const shipped = JSON.parse(readFileSync(new URL('manifest.json', release), 'utf8'));
  for (const [id] of PUBLIC_NUISANCE) assert.ok(shipped[id] > 0, id);
  const episodeDuration = PUBLIC_NUISANCE.reduce((total, [id]) => total + shipped[id], 0);
  assert.ok(episodeDuration >= 25 * 60, `Public Nuisance has ${episodeDuration.toFixed(1)} seconds of airtime`);
  for (const station of RADIO_STATIONS) {
    const playable = station.tracks.filter(([id]) => Number.isFinite(shipped[id]) && shipped[id] > 0);
    assert.ok(playable.length >= 5, `${station.name} has ${playable.length} playable songs`);
    assert.equal(new Set(playable.map(([id]) => id)).size, playable.length, station.name);
    const first = onAir(station, shipped, 0);
    assert.ok(first, station.name);
    let elapsed = -first.offset;
    for (const [id, title] of playable) {
      if (station.id === 'dead-air') elapsed += episodeDuration;
      const playing = onAir(station, shipped, elapsed + shipped[id] / 2);
      assert.equal(playing?.id, id, station.name);
      assert.equal(playing?.title, title, station.name);
      elapsed += shipped[id];
    }
    assert.equal(onAir(station, shipped, elapsed + 0.1)?.id, first.id, station.name);
    assert.ok(shipped[`id-${station.id}`] > 0, station.name);
    if (station.id !== 'dead-air') {
      assert.ok(shipped[`${station.spot.id}-1`] > 0, station.name);
      assert.ok(shipped[`${station.spot.id}-2`] > 0, station.name);
    }
  }
  assert.ok(shipped['radio-tune'] > 0);
  for (const [id, duration] of Object.entries(shipped)) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.ok(typeof duration === 'number' && Number.isFinite(duration) && duration > 0, id);
    assert.ok(statSync(new URL(`${id}.mp3`, release)).size > 0, id);
  }
});
