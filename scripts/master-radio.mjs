import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { RADIO_STATIONS } from '../game/radio-content.ts';

const raw = resolve('artifacts/audio/raw');
const destination = resolve('artifacts/audio/radio');
mkdirSync(destination, { recursive: true });
const encoder = process.env.LOW_WATER_FFMPEG || 'ffmpeg';
const probe = process.env.LOW_WATER_FFPROBE || 'ffprobe';

const stationEQ = {
  'blue-hour': 'highpass=f=38,equalizer=f=245:t=q:w=0.8:g=-1.8,equalizer=f=1750:t=q:w=0.8:g=0.8',
  'saint-fm': 'highpass=f=38,equalizer=f=320:t=q:w=0.9:g=-1.4,equalizer=f=5100:t=q:w=1:g=-1.2',
  'iron-radio': 'highpass=f=46,equalizer=f=230:t=q:w=0.9:g=-1.7,equalizer=f=2900:t=q:w=1.2:g=-2.1',
  'wvb-civic': 'highpass=f=155,lowpass=f=5100,equalizer=f=480:t=q:w=0.9:g=-0.8',
  'dead-air': 'highpass=f=43,equalizer=f=200:t=q:w=0.9:g=-1.6,lowpass=f=11500',
};
const voiceEQ = 'highpass=f=92,equalizer=f=265:t=q:w=1.1:g=-1.5,equalizer=f=2100:t=q:w=0.9:g=1.2,acompressor=threshold=0.125:ratio=2:attack=16:release=100';
const manifest = {};

function run(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || `${program} failed.`);
  return result;
}

function duration(file) {
  const result = run(probe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const seconds = Number(result.stdout.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`Missing duration for ${file}`);
  return seconds;
}

function normalization(input, eq, target) {
  const goal = `I=${target}:TP=-1.7:LRA=8`;
  const analysis = run(encoder, ['-nostdin', '-hide_banner', '-i', input, '-af', `${eq},loudnorm=${goal}:print_format=json`, '-vn', '-f', 'null', '-']);
  const match = analysis.stderr.match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!match) throw new Error(`Loudness analysis failed for ${input}`);
  const report = JSON.parse(match[0]);
  const measurements = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'];
  if (measurements.some(field => !Number.isFinite(Number(report[field])))) throw new Error(`Invalid loudness readings for ${input}`);
  return `loudnorm=${goal}:measured_I=${report.input_i}:measured_TP=${report.input_tp}:measured_LRA=${report.input_lra}:measured_thresh=${report.input_thresh}:offset=${report.target_offset}:linear=true`;
}

function render(id, input, filter, channels = 2) {
  const workingFile = resolve(destination, `${id}.working.mp3`);
  const output = resolve(destination, `${id}.mp3`);
  run(encoder, ['-nostdin', '-v', 'error', '-y', '-i', input, '-vn', '-map_metadata', '0', '-af', filter,
    '-ac', String(channels), '-ar', '48000', '-c:a', 'libmp3lame', '-b:a', channels === 1 ? '112k' : '160k', workingFile]);
  manifest[id] = duration(workingFile);
  renameSync(workingFile, output);
  console.log(`${id}  ${manifest[id].toFixed(2)}s`);
}

for (const station of RADIO_STATIONS) {
  const eq = stationEQ[station.id];
  let firstTrack;
  for (const [id] of station.tracks) {
    const input = resolve(raw, 'suno', station.id, `${id}.wav`);
    if (!existsSync(input)) continue;
    render(id, input, `${eq},${normalization(input, eq, -16)}`);
    firstTrack ??= id;
  }
  if (firstTrack) {
    const input = resolve(destination, `${firstTrack}.mp3`);
    const imaging = 'atrim=start=1.1:duration=1.5,asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=1.12:d=0.36,volume=-5dB';
    render(`id-${station.id}`, input, imaging);
  }
  for (const take of [1, 2]) {
    const input = resolve(raw, 'elevenlabs', 'radio-vo', `${station.spot.id}_t0${take}.mp3`);
    if (!existsSync(input)) continue;
    const eq = station.id === 'wvb-civic' ? `${voiceEQ},highpass=f=155,lowpass=f=5100` : voiceEQ;
    render(`${station.spot.id}-${take}`, input, `${eq},${normalization(input, eq, -18)}`, 1);
  }
}

const tune = resolve(raw, 'elevenlabs', 'sfx-radio-tune', 'sfx-radio-tune_t01.wav');
if (existsSync(tune)) {
  render('radio-tune', tune, 'atrim=duration=0.24,highpass=f=540,lowpass=f=3900,afade=t=in:d=0.02,afade=t=out:st=0.15:d=0.09,volume=-9dB', 1);
}

const workingManifest = resolve(destination, 'manifest.working.json');
writeFileSync(workingManifest, JSON.stringify(manifest, null, 2) + '\n');
renameSync(workingManifest, resolve(destination, 'manifest.json'));
