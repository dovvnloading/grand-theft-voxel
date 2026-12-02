import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { NIGHT_JOBS } from '../game/night-work';
import { STREET_JOB_FOLEY, STREET_JOB_TURNS, STREET_TESTIMONY_TURNS, streetJobRecording } from '../game/street-job-takes';

test('every street contact and signature prop resolves to a shipped Opus recording', () => {
  for (const job of NIGHT_JOBS) {
    const turns = STREET_JOB_TURNS[job.id];
    assert.equal(turns[0].speaker, job.contact);
    assert.equal(turns[0].text, job.line);
    assert.ok(turns[0].end > turns[0].start && turns[0].end < 6);
    assert.ok(STREET_JOB_FOLEY.has(job.id));
    for (const type of ['vo', 'sfx'] as const) {
      const file = readFileSync(new URL('../public/' + streetJobRecording(job.id, type), import.meta.url));
      assert.equal(file.subarray(0, 4).toString(), 'OggS');
      assert.ok(file.subarray(0, 128).includes(Buffer.from('OpusHead')), job.id);
    }
  }
});

test('June and Mara finish their recorded exchange before the live mic closes', () => {
  const stage = NIGHT_JOBS.find(job => job.id === 'dead-air')!.stages.find(beat => beat.action === 'broadcast')!;
  assert.deepEqual(STREET_TESTIMONY_TURNS.map(turn => turn.speaker.toLowerCase()), ['june', 'mara', 'june']);
  for (const [index, turn] of STREET_TESTIMONY_TURNS.entries()) {
    assert.ok(turn.end > turn.start);
    if (index) assert.ok(turn.start >= STREET_TESTIMONY_TURNS[index-1].end);
  }
  const end = STREET_TESTIMONY_TURNS.at(-1)!.end;
  assert.ok(stage.seconds! >= end && stage.seconds! - end <= 1.2);
  const recording = readFileSync(new URL('../public/audio/street-jobs/dead-air-testimony.ogg', import.meta.url));
  assert.ok(recording.subarray(0, 128).includes(Buffer.from('OpusHead')));
});
