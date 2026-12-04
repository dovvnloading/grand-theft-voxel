/** Enabled only by a loopback development review. Meter taps leave the audible mix alone. */
interface MixReading {
  voice: number;
  engine: number;
  street: number;
  mix: number;
}
export function installMixReview(
  ctx: AudioContext,
  nodes: { voice: AudioNode; engine: AudioNode; street: AudioNode; mix: AudioNode }
) {
  const taps = Object.fromEntries(
    Object.entries(nodes).map(([key, node]) => {
      const tap = ctx.createAnalyser();
      tap.fftSize = 2048;
      node.connect(tap);
      return [key, tap];
    })
  ) as Record<keyof MixReading, AnalyserNode>;
  const dest = ctx.createMediaStreamDestination();
  nodes.mix.connect(dest);
  const scratch = new Float32Array(2048);
  const read = (tap: AnalyserNode) => {
    tap.getFloatTimeDomainData(scratch);
    let power = 0;
    for (const v of scratch) power += v * v;
    return 10 * Math.log10(Math.max(1e-12, power / scratch.length));
  };
  let rows: MixReading[] = [],
    timer = 0,
    rec: MediaRecorder | undefined;
  const api = {
    start() {
      if (rec?.state === 'recording') return;
      rows = [];
      rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus' });
      rec.start();
      timer = window.setInterval(
        () =>
          rows.push({
            voice: read(taps.voice),
            engine: read(taps.engine),
            street: read(taps.street),
            mix: read(taps.mix),
          }),
        40
      );
    },
    stop: () =>
      new Promise<{
        samples: number;
        voiced: number;
        voice: number;
        engine: number;
        street: number;
        mix: number;
        audio: string;
      }>((resolve) => {
        if (!rec || rec.state !== 'recording') throw Error('Start the local recording first');
        clearInterval(timer);
        rec.ondataavailable = async (e) => {
          const reader = new FileReader();
          reader.onload = () => {
            const voiced = rows.filter((r) => r.voice > -41);
            const median = (k: keyof MixReading) => {
              const vals = voiced.map((r) => r[k]).sort((a, b) => a - b);
              return Number((vals[Math.floor(vals.length / 2)] ?? -120).toFixed(1));
            };
            resolve({
              samples: rows.length,
              voiced: voiced.length,
              voice: median('voice'),
              engine: median('engine'),
              street: median('street'),
              mix: median('mix'),
              audio: String(reader.result),
            });
          };
          reader.readAsDataURL(e.data);
        };
        rec.stop();
      }),
  };
  Object.defineProperty(window, 'highWaterMix', { configurable: true, value: api });
}
