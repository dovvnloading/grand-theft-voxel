/** The positions are shared by the DOM masks and the street atlas renderer. */
const signNames = [
  'map', 'pause', 'radio', 'sound',
  'right', 'close', 'settings', 'controller',
  'pin', 'pager', 'journal', 'save',
  'key', 'beacon', 'harbor', 'left',
  'home', 'bus', 'car', 'walk',
  'repair', 'clinic', 'case', 'ammo',
  'star', 'alert', 'heading', 'diamond',
  'cash', 'lock', 'companion', 'reset',
  'melee', 'handgun', 'smg', 'rifle',
  'shotgun', 'precision', 'heavy', 'throwable',
  'utility', 'aim', 'aim-armed', 'hit',
  'phone', 'tape', 'gauge', 'time',
] as const;

const cityNames = [
  'hanger', 'dining', 'door', 'ticket',
  'train', 'anchor', 'helicopter', 'flag',
  'hoist', 'till', 'taxi', 'tow',
  'parcel', 'lighthouse', 'vinyl', 'medic',
  'stitch', 'static-record', 'shears', 'anvil',
  'wildlife', 'squall', 'ferry', 'witness',
  'bell-auto', 'contract', 'cover', 'pier',
] as const;

const serviceNames = [
  'motor-ads', 'eight-ball', 'car-title', 'inspection',
  'belt-pager', 'citation', 'emergency', 'plate-id',
] as const;

const surveyNames = [
  'turn-left', 'continue-straight', 'turn-around', 'rejoin-route',
  'locate', 'itinerary', 'map-key', 'compass',
  'boat-bearing', 'aircraft-bearing', 'map-search', 'arrival',
] as const;

const partnerNames = [
  'ride-crew', 'ride-meet', 'ride-cab', 'ride-follow',
  'ride-hold', 'ride-guard', 'ride-quiet', 'ride-part-ways',
  'ride-board', 'ride-seat', 'ride-rescue', 'ride-standby',
] as const;

const archiveNames = [
  'save-index', 'save-disk', 'save-open', 'save-auto',
  'save-backup', 'save-import', 'save-export', 'save-rename',
  'save-delete', 'save-damaged', 'save-replace', 'save-options',
] as const;

const streetFileNames = [
  'crew-hookline', 'crew-velvet', 'crew-spur', 'crew-security',
  'crew-after-hours', 'crew-cutwater', 'rival-ledger', 'rival-sealed',
  'rival-buyer', 'rival-radio', 'incident-register', 'incident-surrender',
  'incident-standoff', 'incident-exit', 'incident-shutter', 'incident-takings',
] as const;

const chapterNames = [
  'chapter-ribbon', 'chapter-pier', 'chapter-chair', 'chapter-bulb',
  'chapter-garage', 'chapter-freight', 'chapter-bell', 'chapter-hazard',
  'chapter-table', 'chapter-monument', 'chapter-stage', 'chapter-jackpot',
  'chapter-lantern', 'chapter-coach', 'chapter-orchard', 'chapter-notebook',
] as const;

const fieldNames = [
  'field-use', 'field-brake', 'field-dodge', 'field-cycle',
  'field-refill', 'field-strike', 'field-rise', 'field-descend',
  'fork-up', 'fork-down', 'yard-horn', 'yard-load',
  'field-barrier', 'field-observe', 'field-report', 'shift-clock',
] as const;

const activityNames = [
  'pool-cue', 'pool-rack', 'pool-place', 'pool-pocket',
  'pool-guide', 'pool-stake', 'race-time', 'race-grid',
  'race-podium', 'race-gate', 'road-capture', 'road-stop',
  'road-report', 'work-ticket', 'city-edition', 'work-receipt',
] as const;

const deskNames = [
  'swim-fast', 'foot-sprint', 'air-hover', 'radio-power',
  'signal-stop', 'signal-wait', 'signal-go', 'stop-junction',
  'caption-size', 'reduced-motion', 'steady-light', 'picture-detail',
  'rail-request', 'case-verified', 'case-disputed', 'rail-platform',
] as const;

const caseNames = [
  'case-file', 'case-investigator', 'case-dormant', 'case-carbon',
  'case-testimony', 'case-transfer', 'case-packet', 'case-liaison',
  'case-recognition', 'case-witness', 'case-plate', 'case-person',
  'case-closed', 'case-withdrawn', 'case-hourglass', 'case-archive',
] as const;

export type Sign = typeof signNames[number] | typeof cityNames[number] | typeof serviceNames[number] | typeof surveyNames[number] | typeof partnerNames[number]
  | typeof archiveNames[number] | typeof streetFileNames[number] | typeof chapterNames[number] | typeof fieldNames[number] | typeof activityNames[number] | typeof deskNames[number] | typeof caseNames[number];
export const crewSigns: Record<string, Sign> = {
  hookline: 'crew-hookline', 'velvet-ledger': 'crew-velvet', 'spur-dogs': 'crew-spur',
  'gilt-security': 'crew-security', 'after-hours': 'crew-after-hours', cutwater: 'crew-cutwater',
};

export const investigationMarkerSigns = { transfer: 'case-transfer', packet: 'case-packet', deal: 'case-liaison' } as const;

export const interfaceArt = (name: string) => (import.meta.env?.BASE_URL ?? './') + 'interface/' + name;

interface SignPlate { file: string; cell: number; rows: number; }
const plates = new Map<Sign, SignPlate>();
for (const [names, file] of [
  [signNames, 'signs.webp'], [cityNames, 'display/city-signs.webp'],
  [serviceNames, 'display/motor-and-city-signs.webp'], [surveyNames, 'display/survey-signs.webp'],
  [partnerNames, 'display/ride-together-signs.webp'], [archiveNames, 'display/save-signs.webp'],
  [streetFileNames, 'display/street-file-signs.webp'], [chapterNames, 'display/chapter-signs.webp'],
  [fieldNames, 'display/field-controls.webp'], [activityNames, 'display/activity-signs.webp'],
  [deskNames, 'display/desk-signs.webp'], [caseNames, 'display/case-desk-signs.webp'],
] as const) {
  names.forEach((name, cell) => plates.set(name, { file, cell, rows: names.length / 4 }));
}

export const signPlate = (name: Sign) => plates.get(name)!;

export function sign(name: Sign, extraClass = ''): string {
  const { cell, rows, file } = signPlate(name);
  const x = cell % 4 * 100 / 3, y = Math.floor(cell / 4) * 100 / (rows - 1);
  const art = interfaceArt(file);
  // A URL inside a custom property resolves from the consuming stylesheet.
  // Pin DOM masks to the document so built CSS under assets/ uses the same sheet.
  const sheet = typeof document === 'undefined' ? art : new URL(art, document.baseURI).href;
  return `<i aria-hidden="true" class="ui-sign ${extraClass}" style="--sign-sheet:url('${sheet}');--sign-height:${rows * 100}%;--sign-x:${x}%;--sign-y:${y}%"></i>`;
}

/** Keep the live readout in place and replace its mark only on a symbol change. */
export function setSign(slot: HTMLElement, name: Sign): void {
  if (slot.dataset.sign === name) return;
  slot.innerHTML = sign(name);
  slot.dataset.sign = name;
}

// Cache small tinted stamps once. Both map scales use the same source silhouettes.
const sheets = new Map<string, HTMLImageElement>();
const stamps = new Map<string, HTMLCanvasElement>();
let arrived = 0;
/** Counts sign sheets as they load, so a map painted once knows when its placeholders are stale. */
export const signArtEpoch = (): number => arrived;
export function paintSign(ctx: CanvasRenderingContext2D, name: Sign, x: number, y: number, size: number, ink = '#ffffff', backing: string | null = '#1e1e21') {
  const { file, cell } = signPlate(name);
  let sheet = sheets.get(file);
  if (!sheet) {
    sheet = new Image();
    sheet.addEventListener('load', () => { arrived++; }, { once: true });
    sheet.src = interfaceArt(file);
    sheets.set(file, sheet);
  }
  if (backing) {
    ctx.fillStyle = backing;
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!sheet.naturalWidth) {
    ctx.fillStyle = ink;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    return;
  }
  const key = name + ink;
  let stamp = stamps.get(key);
  if (!stamp) {
    stamp = document.createElement('canvas');
    stamp.width = stamp.height = 48;
    const brush = stamp.getContext('2d')!;
    const side = sheet.naturalWidth / 4;
    brush.drawImage(sheet, cell % 4 * side, Math.floor(cell / 4) * side, side, side, 0, 0, 48, 48);
    brush.globalCompositeOperation = 'source-in';
    brush.fillStyle = ink;
    brush.fillRect(0, 0, 48, 48);
    stamps.set(key, stamp);
  }
  ctx.drawImage(stamp, x - size / 2, y - size / 2, size, size);
}
