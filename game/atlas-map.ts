import type { GameState, Vec2, ViewBounds } from './core/types';
import { WORLD } from './world';
import { COUNTY_END, countyOpen } from './bellwether';
import { MARINE_BOUNDS } from './marine-world';
import { chapterNumber } from './regions/chapter';
import { FAR_SHORE, isFarShore } from './regions/finale';
import { GATEWAYS, REGIONS, stageForChapter } from './regions/world';
import { ISLAND_ATTRACTIONS, ISLAND_BOUNDS, ISLAND_COAST, ISLAND_SOLIDS, type IslandAttraction } from './vacation-island';
import { sampleTransitPose } from './rail-transit';
import { paintSign, type Sign } from './ui-art';
import { CHART_INK } from './map-ink';
import type { ChartAccess, ChartBox } from './atlas-cartography';

/** View coordinates use CSS pixels, independent of canvas backing resolution. */
export interface AtlasMapView {
  center: Vec2;
  scale: number;
  /** Indexed, selectable places are drawn by the atlas controller. Live events remain. */
  hidePlaces?: boolean;
  /** A finished picture with its own framing and no controller above it, such as the pause map. */
  still?: boolean;
  /** Boxes, in CSS pixels, of the symbols drawn above the sheet. Area names sit clear of them. */
  avoid?: readonly ChartBox[];
}
export const islandStopSigns: Record<IslandAttraction['kind'], Sign> = {
  return: 'ferry', rest: 'home', refresh: 'dining', postcard: 'lighthouse',
};

export type AtlasMapDomain = 'mainland' | 'saltwind' | 'far-shore';
export interface AtlasScreenPoint { x: number; y: number }

export function atlasMapDomain(state: GameState): AtlasMapDomain {
  return state.lottery?.vacation.trip ? 'saltwind' : isFarShore(state.regional?.finale) ? 'far-shore' : 'mainland';
}

const SEA_MARGIN = 70;

/** The territory the campaign has opened. The survey draws nothing beyond it. */
export function atlasChartAccess(state: GameState): ChartAccess {
  return { county: countyOpen(state), regions: REGIONS.slice(0, stageForChapter(chapterNumber(state.regional))) };
}

/** Extents follow exactly the regions the campaign has opened; no future geography leaks. */
export function atlasMapBounds(state: GameState): ViewBounds {
  const domain = atlasMapDomain(state);
  if (domain === 'saltwind') return { ...ISLAND_BOUNDS };
  if (domain === 'far-shore') return { ...FAR_SHORE };
  const { regions } = atlasChartAccess(state);
  const gates = GATEWAYS.filter(gate => regions.some(region => region.id === gate.region));
  const gatePoints = gates.flatMap(gate => gate.road.nodes);
  // A margin of open water keeps every coast on the sheet instead of on its edge.
  return {
    minX: Math.min(WORLD.bounds.minX, MARINE_BOUNDS.minX, ...regions.map(region => region.bounds.minX), ...gatePoints.map(point => point.x)) - SEA_MARGIN,
    maxX: Math.max(countyOpen(state) ? COUNTY_END : WORLD.bounds.maxX, MARINE_BOUNDS.maxX, ...regions.map(region => region.bounds.maxX), ...gatePoints.map(point => point.x)) + SEA_MARGIN,
    minZ: Math.min(WORLD.bounds.minZ, MARINE_BOUNDS.minZ, ...regions.map(region => region.bounds.minZ), ...gatePoints.map(point => point.z)) - SEA_MARGIN,
    maxZ: Math.max(WORLD.bounds.maxZ, MARINE_BOUNDS.maxZ, ...regions.map(region => region.bounds.maxZ), ...gatePoints.map(point => point.z)) + SEA_MARGIN,
  };
}

export function fitAtlasMap(bounds: ViewBounds, width: number, height: number, padding = 36): AtlasMapView {
  return {
    center: { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 },
    scale: Math.max(.005, Math.min(Math.max(1, width - padding * 2) / Math.max(1, bounds.maxX - bounds.minX),
      Math.max(1, height - padding * 2) / Math.max(1, bounds.maxZ - bounds.minZ))),
    hidePlaces: true,
  };
}

export function atlasProject(point: Vec2, view: AtlasMapView, width: number, height: number): AtlasScreenPoint {
  return { x: width / 2 + (point.x - view.center.x) * view.scale, y: height / 2 + (point.z - view.center.z) * view.scale };
}

export function atlasUnproject(point: AtlasScreenPoint, view: AtlasMapView, width: number, height: number): Vec2 {
  const scale = Math.max(.00001, view.scale);
  return { x: view.center.x + (point.x - width / 2) / scale, z: view.center.z + (point.y - height / 2) / scale };
}

/** Permit edge inspection, while keeping the survey within reach after a long drag. */
export function clampAtlasMap(view: AtlasMapView, bounds: ViewBounds, width: number, height: number): AtlasMapView {
  const fit = fitAtlasMap(bounds, width, height);
  const scale = Math.max(fit.scale * .8, Math.min(Math.max(10, fit.scale * 16), Number.isFinite(view.scale) ? view.scale : fit.scale));
  const center = {
    x: Number.isFinite(view.center.x) ? Math.max(bounds.minX, Math.min(bounds.maxX, view.center.x)) : fit.center.x,
    z: Number.isFinite(view.center.z) ? Math.max(bounds.minZ, Math.min(bounds.maxZ, view.center.z)) : fit.center.z,
  };
  return { ...view, center, scale };
}

/** Shared contrast casing keeps a route legible across asphalt, water and pale roofs. */
export function paintAtlasRoute(ctx: CanvasRenderingContext2D, route: readonly Vec2[],
  x: (value: number) => number, z: (value: number) => number, pixelRatio: number, water = false): void {
  if (route.length < 2) return;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  route.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z)));
  ctx.strokeStyle = CHART_INK.routeEdge; ctx.lineWidth = 7 * pixelRatio; ctx.stroke();
  if (water) ctx.setLineDash([9 * pixelRatio, 6 * pixelRatio]);
  ctx.strokeStyle = CHART_INK.route; ctx.lineWidth = 3.5 * pixelRatio; ctx.stroke();
  ctx.restore();
}

/** Each bearing stamp faces north on the sign sheet. All map scales rotate about its center. */
export function paintBearing(ctx: CanvasRenderingContext2D, icon: Sign, x: number, y: number, heading: number, size: number, ink: string = CHART_INK.label): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(heading);
  paintSign(ctx, icon, 0, 0, size, ink);
  ctx.restore();
}

/** The line and its stations belong to the survey sheet; this layer is the live trains. */
export function drawAtlasTrains(ctx: CanvasRenderingContext2D, state: GameState, x: (value: number) => number,
  z: (value: number) => number, pixelRatio: number): void {
  for (const train of state.rail?.trains ?? []) {
    const pose = sampleTransitPose(train.distance), size = 4 * pixelRatio;
    ctx.save(); ctx.translate(x(pose.x), z(pose.z)); ctx.rotate(pose.heading);
    ctx.fillStyle = state.rail?.ride?.trainId === train.id ? '#f294a9' : '#eef1f6';
    ctx.strokeStyle = '#10131a'; ctx.lineWidth = pixelRatio;
    ctx.fillRect(-size * .7, -size * 1.5, size * 1.4, size * 2.5);
    ctx.strokeRect(-size * .7, -size * 1.5, size * 1.4, size * 2.5);
    ctx.restore();
  }
}

/** Saltwind Cay in the survey sheet's inks: sea, shelves, sand, green ground, jetty and buildings. */
export function paintIslandGround(ctx: CanvasRenderingContext2D, x: (value: number) => number, z: (value: number) => number,
  scale: number, ratio: number, width: number, height: number): void {
  const coast = () => {
    ctx.beginPath();
    ISLAND_COAST.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z)));
    ctx.closePath();
  };
  // The same sea, shelves and sand as the mainland sheet.
  ctx.fillStyle = CHART_INK.sea; ctx.fillRect(0, 0, width, height);
  ctx.save(); ctx.lineJoin = 'round';
  [26, 15, 7].forEach((reach, index) => {
    coast(); ctx.strokeStyle = CHART_INK.shelf[index]; ctx.lineWidth = reach * scale; ctx.stroke();
  });
  coast(); ctx.fillStyle = CHART_INK.beach; ctx.fill();
  ctx.fillStyle = CHART_INK.garden; ctx.beginPath();
  ISLAND_COAST.forEach((point, index) => index ? ctx.lineTo(x(point.x * .86), z(point.z * .86)) : ctx.moveTo(x(point.x * .86), z(point.z * .86)));
  ctx.closePath(); ctx.fill();
  coast(); ctx.strokeStyle = CHART_INK.coast; ctx.globalAlpha = .7; ctx.lineWidth = Math.max(1, 1.1 * ratio); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = CHART_INK.timber; ctx.fillRect(x(-3.1), z(25), 6.2 * scale, 22 * scale);
  ctx.strokeStyle = CHART_INK.outline; ctx.lineWidth = Math.max(.75, .8 * ratio);
  for (const solid of ISLAND_SOLIDS) {
    const palm = solid.id.includes('palm-');
    ctx.fillStyle = palm ? CHART_INK.tree : CHART_INK.named[2];
    ctx.fillRect(x(solid.x - solid.width / 2), z(solid.z - solid.depth / 2), solid.width * scale, solid.depth * scale);
    if (!palm) ctx.strokeRect(x(solid.x - solid.width / 2), z(solid.z - solid.depth / 2), solid.width * scale, solid.depth * scale);
  }
  ctx.restore();
}

/**
 * Saltwind Cay for every map: the atlas, the pause still and the minimap.
 * `symbol` shrinks the stops, route and arrow for a small map.
 */
export function drawAtlasIsland(canvas: HTMLCanvasElement, state: GameState, route: readonly Vec2[], view: AtlasMapView, symbol = 1, showPlayer = true): void {
  const ctx = canvas.getContext('2d'), trip = state.lottery?.vacation.trip;
  if (!ctx || !trip) return;
  const ratio = canvas.width / (canvas.clientWidth || canvas.width), scale = view.scale * ratio, unit = ratio * symbol;
  const x = (value: number) => canvas.width / 2 + (value - view.center.x) * scale;
  const z = (value: number) => canvas.height / 2 + (value - view.center.z) * scale;
  const postcards = state.lottery.vacation.postcards;
  paintIslandGround(ctx, x, z, scale, ratio, canvas.width, canvas.height);
  paintAtlasRoute(ctx, route, x, z, unit);
  if (!view.hidePlaces) for (const stop of ISLAND_ATTRACTIONS) {
    // A postcard already collected fades, as a found item does on the mainland.
    const collected = !!stop.postcard && postcards.includes(stop.postcard);
    paintSign(ctx, islandStopSigns[stop.kind],
      x(stop.x), z(stop.z), 20 * unit, collected ? CHART_INK.reference : CHART_INK.stock);
  }
  if (showPlayer) paintBearing(ctx, 'heading', x(trip.x), z(trip.z), trip.heading, 26 * unit);
  const label = view.still || symbol !== 1
    ? `Saltwind Cay visitor map. ${postcards.length} of 3 postcards collected. Return at the southern jetty.${route.length ? ' Selected walking route shown.' : ''}`
    : 'Interactive Saltwind Cay map. The southern jetty is the return launch.';
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
}
