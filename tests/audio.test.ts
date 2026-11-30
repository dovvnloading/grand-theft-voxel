import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from '../game/audio';

class Parameter {
  value = 0; target = 0;
  cancelScheduledValues() {}
  setTargetAtTime(value: number) { this.target = value; }
  setValueAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
}
class AudioNodeStub {
  gain = new Parameter(); frequency = new Parameter(); Q = new Parameter(); pan = new Parameter();
  threshold = new Parameter(); knee = new Parameter(); ratio = new Parameter(); attack = new Parameter(); release = new Parameter();
  disconnected = false;
  connect(_node: unknown) {}
  disconnect() { this.disconnected = true; }
}
class SourceStub extends AudioNodeStub {
  stopped = false;
  onended: (() => void) | null = null;
  start() {}
  stop(at?: number) {
    if (at !== undefined) return;
    this.stopped = true; this.onended?.();
  }
}
class ContextStub {
  static last: ContextStub;
  state = 'running'; currentTime = 0; sampleRate = 8000;
  destination = new AudioNodeStub();
  gains: AudioNodeStub[] = []; sources: SourceStub[] = [];
  closed = 0;
  constructor() { ContextStub.last = this; }
  createGain() { const node = new AudioNodeStub(); this.gains.push(node); return node; }
  createDynamicsCompressor() { return new AudioNodeStub(); }
  createBiquadFilter() { return new AudioNodeStub(); }
  createStereoPanner() { return new AudioNodeStub(); }
  createOscillator() { const source = new SourceStub(); this.sources.push(source); return source; }
  createBufferSource() { return this.createOscillator(); }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; this.closed++; }
}

test('focus-loss audio pause silences without another render update and cleanup stops scheduled voices', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  Object.defineProperty(globalThis, 'AudioContext', { configurable: true, value: ContextStub });
  const audio = new AudioEngine();
  try {
    audio.setVolume(.42);
    await audio.start();
    const context = ContextStub.last, master = context.gains[0];
    assert.equal(master.gain.target, .42);
    audio.play('complete'); // Includes notes scheduled in the future.
    const sourcesBeforePause = context.sources.length;
    audio.setPaused(true);
    assert.equal(master.gain.target, 0, 'a hidden tab may never deliver the next animation frame');
    audio.play('pager');
    assert.equal(context.sources.length, sourcesBeforePause, 'paused effects must not queue a burst on resume');
    audio.setVolume(.7);
    assert.equal(master.gain.target, 0, 'changing a setting must not unmute a paused game');
    audio.setPaused(false);
    assert.equal(master.gain.target, .7);
    audio.play('interact');
    assert.ok(context.sources.length > sourcesBeforePause);
    audio.dispose(); audio.dispose();
    assert.equal(context.closed, 1);
    assert.ok(context.sources.every(source => source.stopped && source.disconnected));
  } finally {
    audio.dispose();
    if (previous) Object.defineProperty(globalThis, 'AudioContext', previous);
    else Reflect.deleteProperty(globalThis, 'AudioContext');
  }
});
