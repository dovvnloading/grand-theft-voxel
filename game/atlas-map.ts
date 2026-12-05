import type { GameState, Vec2, ViewBounds } from './core/types';
import { WORLD } from './world';
import { COUNTY_END, countyOpen } from './bellwether';
import { MARINE_BOUNDS } from './marine-world';
import { chapterNumber } from './regions/chapter';
import { FAR_SHORE, isFarShore } from './regions/finale';
import { GATEWAYS, REGIONS, stageForChapter } from './regions/world';
import { ISLAND_ATTRACTIONS, ISLAND_BOUNDS, ISLAND_COAST, ISLAND_SOLIDS } from './vacation-island';
import { sampleTransitPose, TRANSIT_ROUTE_LENGTH } from './rail-transit';
import { paintSign } from './ui-art';

/** View coordinates use CSS pixels, independent of canvas backing resolution. */
export interface AtlasMapView {
  center: Vec2;
  scale: number;
  /** Indexed, selectable places are drawn by the atlas controller. Live events remain. */
  hidePlaces?: boolean;
}
export type AtlasMapDomain = 'mainland' | 'saltwind' | 'far-shore';
export interface AtlasScreenPoint { x: number; y: number }

export function atlasMapDomain(state: GameState): AtlasMapDomain {
  return state.lottery?.vacation.trip ? 'saltwind' : isFarShore(state.regional?.finale) ? 'far-shore' : 'mainland';
}

/** Extents follow exactly the regions the campaign has opened; no future geography leaks. */
export function atlasMapBounds(state: GameState): ViewBounds {
  const domain = atlasMapDomain(state);
  if (domain === 'saltwind') return { ...ISLAND_BOUNDS };
  if (domain === 'far-shore') return { ...FAR_SHORE };
  const regions = REGIONS.slice(0, stageForChapter(chapterNumber(state.regional)));
  const gates = GATEWAYS.filter(gate => regions.some(region => region.id === gate.region));
  const gatePoints = gates.flatMap(gate => gate.road.nodes);
  return {
    minX: Math.min(WORLD.bounds.minX, MARINE_BOUNDS.minX, ...regions.map(region => region.bounds.minX), ...gatePoints.map(point => point.x)),
    maxX: Math.max(countyOpen(state) ? COUNTY_END : WORLD.bounds.maxX, MARINE_BOUNDS.maxX, ...regions.map(region => region.bounds.maxX), ...gatePoints.map(point => point.x)),
    minZ: Math.min(WORLD.bounds.minZ, MARINE_BOUNDS.minZ, ...regions.map(region => region.bounds.minZ), ...gatePoints.map(point => point.z)),
    maxZ: Math.max(WORLD.bounds.maxZ, MARINE_BOUNDS.maxZ, ...regions.map(region => region.bounds.maxZ), ...gatePoints.map(point => point.z)),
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
  ctx.strokeStyle = '#151a21'; ctx.lineWidth = 7 * pixelRatio; ctx.stroke();
  if (water) ctx.setLineDash([9 * pixelRatio, 6 * pixelRatio]);
  ctx.strokeStyle = '#f294a9'; ctx.lineWidth = 3.5 * pixelRatio; ctx.stroke();
  ctx.restore();
}

const railSamples = Math.ceil(TRANSIT_ROUTE_LENGTH / 7);
const railRoute = Array.from({ length: railSamples + 1 }, (_, index) => sampleTransitPose(index * TRANSIT_ROUTE_LENGTH / railSamples));

/** The selectable station markers come from the catalog; this layer is infrastructure and live trains. */
export function drawAtlasRail(ctx: CanvasRenderingContext2D, state: GameState, x: (value: number) => number,
  z: (value: number) => number, pixelRatio: number): void {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash([]);
  ctx.beginPath(); railRoute.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z)));
  ctx.strokeStyle = '#1e292c'; ctx.lineWidth = 5 * pixelRatio; ctx.stroke();
  ctx.strokeStyle = '#79a9a0'; ctx.lineWidth = 1.5 * pixelRatio; ctx.stroke();
  for (const train of state.rail?.trains ?? []) {
    const pose = sampleTransitPose(train.distance), size = 4 * pixelRatio;
    ctx.save(); ctx.translate(x(pose.x), z(pose.z)); ctx.rotate(pose.heading);
    ctx.fillStyle = state.rail?.ride?.trainId === train.id ? '#f294a9' : '#d6e6dc';
    ctx.strokeStyle = '#182526'; ctx.lineWidth = pixelRatio;
    ctx.fillRect(-size * .7, -size * 1.5, size * 1.4, size * 2.5);
    ctx.strokeRect(-size * .7, -size * 1.5, size * 1.4, size * 2.5);
    ctx.restore();
  }
  ctx.restore();
}

/** Name only real authored roads, once each, with a bounded collision-free label set. */
export function drawAtlasRoadLabels(ctx: CanvasRenderingContext2D,
  roads: readonly { name: string; width: number; nodes: readonly Vec2[] }[],
  x: (value: number) => number, z: (value: number) => number, pixelRatio: number): void {
  const occupied: { x: number; y: number; w: number; h: number }[] = [];
  const width = ctx.canvas.width, height = ctx.canvas.height;
  ctx.save(); ctx.font = `600 ${9 * pixelRatio}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const names = new Set<string>();
  for (const road of [...roads].sort((a, b) => b.width - a.width)) {
    if (occupied.length >= 22 || names.has(road.name)) continue;
    const label = road.name.toUpperCase(), labelWidth = ctx.measureText(label).width;
    let best: { x: number; y: number; length: number; angle: number } | undefined;
    for (let index = 1; index < road.nodes.length; index++) {
      const from = road.nodes[index - 1], to = road.nodes[index];
      const ax = x(from.x), ay = z(from.z), bx = x(to.x), by = z(to.z), dx = bx - ax, dy = by - ay;
      const length = Math.hypot(dx, dy);
      if (length < labelWidth + 30 * pixelRatio) continue;
      const midX = (ax + bx) / 2, midY = (ay + by) / 2;
      if (midX < 18 * pixelRatio || midX > width - 18 * pixelRatio || midY < 18 * pixelRatio || midY > height - 18 * pixelRatio) continue;
      if (!best || length > best.length) best = { x: midX, y: midY, length, angle: Math.atan2(dy, dx) };
    }
    if (!best) continue;
    const cosine = Math.abs(Math.cos(best.angle)), sine = Math.abs(Math.sin(best.angle));
    const w = labelWidth * cosine + 16 * pixelRatio * sine + 12 * pixelRatio;
    const h = labelWidth * sine + 16 * pixelRatio * cosine + 12 * pixelRatio;
    const box = { x: best.x - w / 2, y: best.y - h / 2, w, h };
    if (occupied.some(other => box.x < other.x + other.w && box.x + box.w > other.x && box.y < other.y + other.h && box.y + box.h > other.y)) continue;
    occupied.push(box); names.add(road.name);
    let angle = best.angle;
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    ctx.save(); ctx.translate(best.x, best.y); ctx.rotate(angle);
    ctx.fillStyle = '#a9aaa0e6'; ctx.fillRect(-labelWidth / 2 - 4 * pixelRatio, -7 * pixelRatio, labelWidth + 8 * pixelRatio, 14 * pixelRatio);
    ctx.fillStyle = '#2b3334'; ctx.fillText(label, 0, 0); ctx.restore();
  }
  ctx.restore();
}

/** Interactive counterpart of the visitor map. The original minimap stays unchanged. */
export function drawAtlasIsland(canvas: HTMLCanvasElement, state: GameState, route: readonly Vec2[], view: AtlasMapView): void {
  const ctx = canvas.getContext('2d'), trip = state.lottery?.vacation.trip;
  if (!ctx || !trip) return;
  const ratio = canvas.width / (canvas.clientWidth || canvas.width), scale = view.scale * ratio;
  const x = (value: number) => canvas.width / 2 + (value - view.center.x) * scale;
  const z = (value: number) => canvas.height / 2 + (value - view.center.z) * scale;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#202d34'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save(); ctx.beginPath();
  ISLAND_COAST.forEach((point, index) => index ? ctx.lineTo(x(point.x), z(point.z)) : ctx.moveTo(x(point.x), z(point.z)));
  ctx.closePath(); ctx.fillStyle = '#7f8c7e'; ctx.strokeStyle = '#b5b69c'; ctx.lineWidth = 3 * scale; ctx.stroke(); ctx.fill();
  ctx.fillStyle = '#a49c86'; ctx.fillRect(x(-3.1), z(25), 6.2 * scale, 22 * scale);
  for (const solid of ISLAND_SOLIDS) {
    ctx.fillStyle = solid.id.includes('palm-') ? '#465d50' : '#b4b1a2';
    ctx.fillRect(x(solid.x - solid.width / 2), z(solid.z - solid.depth / 2), solid.width * scale, solid.depth * scale);
  }
  ctx.restore();
  paintAtlasRoute(ctx, route, x, z, ratio);
  if (!view.hidePlaces) for (const stop of ISLAND_ATTRACTIONS) {
    paintSign(ctx, stop.kind === 'return' ? 'anchor' : stop.kind === 'rest' ? 'home' : stop.kind === 'refresh' ? 'dining' : 'diamond',
      x(stop.x), z(stop.z), 20 * ratio, '#eee8d9');
  }
  ctx.save(); ctx.translate(x(trip.x), z(trip.z)); ctx.rotate(trip.heading);
  paintSign(ctx, 'heading', 0, 0, 26 * ratio, '#ffffff'); ctx.restore();
  canvas.setAttribute('aria-label', 'Interactive Saltwind Cay map. The southern jetty is the return launch.');
}
