/** Procedural telephone sound for payphone calls: receiver, dial tone, keypad, ring and line. */
export type TelephoneAnswer = 'person' | 'machine' | 'disconnected' | 'busy';

const DTMF: Readonly<Record<string, readonly [number, number]>> = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336],
};

/** Schedules the whole call and returns the seconds until the other end answers. */
export function playTelephone(context: AudioContext, output: AudioNode, digits: string, rings: number, answer: TelephoneAnswer, talk: number): number {
  const start = context.currentTime + .05;
  // A handset passes roughly 300 Hz to 3.4 kHz.
  const bus = context.createGain(); bus.gain.value = .55;
  const low = context.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 300;
  const high = context.createBiquadFilter(); high.type = 'lowpass'; high.frequency.value = 3400;
  bus.connect(low).connect(high).connect(output);

  const pair = (a: number, b: number, at: number, length: number, level: number) => {
    for (const frequency of [a, b]) {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.frequency.value = frequency; osc.type = 'sine';
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + .012);
      gain.gain.setValueAtTime(level, at + Math.max(.02, length - .015));
      gain.gain.linearRampToValueAtTime(0, at + length);
      osc.connect(gain).connect(bus); osc.start(at); osc.stop(at + length + .02);
    }
  };
  const click = (at: number, level = .09) => {
    const noise = context.createBuffer(1, Math.ceil(context.sampleRate * .03), context.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = noise; gain.gain.value = level;
    source.connect(gain).connect(bus); source.start(at);
  };
  const hiss = (at: number, length: number) => {
    if (length <= 0) return;
    const seconds = Math.min(length, 40), noise = context.createBuffer(1, Math.ceil(context.sampleRate * 2), context.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource(), band = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise; source.loop = true;
    band.type = 'bandpass'; band.frequency.value = 1800; band.Q.value = .7;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(.012, at + .2);
    gain.gain.setValueAtTime(.012, at + seconds - .3);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    source.connect(band).connect(gain).connect(bus); source.start(at); source.stop(at + seconds + .05);
  };

  let at = start;
  click(at, .12); at += .3;
  pair(350, 440, at, .55, .05); at += .65;
  for (const digit of digits) {
    const tones = DTMF[digit];
    if (tones) pair(tones[0], tones[1], at, .085, .06);
    at += .15;
  }
  at += .45;
  if (answer === 'busy') {
    for (let i = 0; i < 4; i++) pair(480, 620, at + i, .5, .045);
    click(at + 4, .1);
    return at + .5 - context.currentTime;
  }
  if (answer === 'disconnected') {
    // The three rising information tones before the recording.
    [913.8, 1370.6, 1776.7].forEach((frequency, i) => pair(frequency, frequency, at + i * .33, .28, .04));
    at += 1.1;
    hiss(at, talk);
    click(at + talk, .1);
    return at - context.currentTime;
  }
  // US ringback cadence, shortened between rings so a call does not stall play.
  for (let i = 0; i < Math.max(1, rings); i++) { pair(440, 480, at, 1.6, .04); at += 2.3; }
  click(at, .11);
  at += .2;
  hiss(at, talk);
  click(at + talk, .12);
  return at - context.currentTime;
}
