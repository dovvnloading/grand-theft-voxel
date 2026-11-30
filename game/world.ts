/** The authored Breakwater / Blackglass slice. Simulation and art share these footprints. */
export interface WorldPoint { x: number; z: number }
export interface Collider extends WorldPoint {
  id: string;
  width: number;
  depth: number;
  height: number;
  kind?: 'warehouse' | 'rowhouse' | 'garage' | 'club' | 'diner' | 'office' | 'container' | 'fence' | 'utility' | 'wall' | 'cover';
  color?: number;
  accent?: number;
  sign?: string;
}
export interface WorldDefinition {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: { vertical: number[]; horizontal: number[]; width: number };
  obstacles: Collider[];
  locations: Record<'yard' | 'starter' | 'target' | 'repair' | 'sideJob' | 'sideDrop', WorldPoint>;
}

export const WORLD: WorldDefinition = {
  bounds: { minX: -132, maxX: 292, minZ: -132, maxZ: 112 },
  roads: { vertical: [-80, 0, 80, 160, 240], horizontal: [-80, 0, 80], width: 14 },
  locations: {
    yard: { x: -43, z: 44 }, starter: { x: -80, z: 92 },
    target: { x: 47, z: -47 }, repair: { x: -43, z: 44 },
    sideJob: { x: 105, z: 76 }, sideDrop: { x: -107, z: -77 },
  },
  obstacles: [
    { id: 'rook-venn', kind: 'garage', x: -44, z: 19, width: 38, depth: 15, height: 7, color: 0x45564b, accent: 0xe0b261, sign: 'ROOK & VENN' },
    { id: 'yard-office', kind: 'office', x: -16, z: 22, width: 9, depth: 19, height: 5, color: 0x655345, accent: 0xc2a06a },
    { id: 'yard-fence-south', kind: 'fence', x: -43, z: 69, width: 62, depth: 0.6, height: 1.7 },
    { id: 'yard-fence-east', kind: 'fence', x: -11, z: 49, width: 0.6, depth: 39, height: 1.7 },
    { id: 'yard-fence-west', kind: 'fence', x: -71, z: 63, width: 0.6, depth: 12, height: 1.7 },
    { id: 'yard-pallets', kind: 'utility', x: -19, z: 62, width: 7, depth: 6, height: 2.1, color: 0x7b6549 },
    { id: 'mercer', kind: 'diner', x: 43, z: 27, width: 36, depth: 22, height: 6.5, color: 0xa7b3a1, accent: 0xe4a45d, sign: 'MERCER DINER' },
    { id: 'mercer-storage', kind: 'warehouse', x: 47, z: 61, width: 45, depth: 14, height: 8.5, color: 0x6b453a, accent: 0x9b6e50, sign: 'COLD STORAGE' },
    { id: 'union', kind: 'warehouse', x: -47, z: -43, width: 45, depth: 45, height: 13, color: 0x6c4b3c, accent: 0xe7b767, sign: 'BREAKWATER' },
    { id: 'union-annex', kind: 'office', x: -15, z: -29, width: 9, depth: 28, height: 9, color: 0x5c6357, accent: 0xb3c1a4 },
    { id: 'union-container', kind: 'container', x: -16, z: -59, width: 8, depth: 17, height: 3.4, color: 0x8e5935 },
    { id: 'saint-electric', kind: 'club', x: 26, z: -25, width: 29, depth: 25, height: 12, color: 0x3d4658, accent: 0xd78cb0, sign: 'SAINT ELECTRIC' },
    { id: 'blackglass-motel', kind: 'rowhouse', x: 46, z: -65, width: 48, depth: 12, height: 11, color: 0x4a565c, accent: 0x88c6bf, sign: 'VACANCY' },
    { id: 'blue-hour', kind: 'rowhouse', x: 61, z: -21, width: 18, depth: 23, height: 8, color: 0x61434b, accent: 0x9bbfb9, sign: 'BLUE HOUR' },
    { id: 'bell-auto', kind: 'garage', x: -111, z: 33, width: 31, depth: 46, height: 7.5, color: 0x536e66, accent: 0xf2bc6d, sign: 'BELL AUTO' },
    { id: 'west-tenements', kind: 'rowhouse', x: -111, z: -38, width: 30, depth: 53, height: 15, color: 0x74534a, accent: 0xd2aa78 },
    { id: 'northwest-cold-store', kind: 'warehouse', x: -111, z: -109, width: 31, depth: 30, height: 13, color: 0x515c5b, accent: 0x90aaa3 },
    { id: 'north-depot', kind: 'warehouse', x: -43, z: -112, width: 56, depth: 22, height: 13, color: 0x6a6658, accent: 0xdca66e, sign: 'BREAKWATER FREIGHT' },
    { id: 'freight-pallets', kind: 'utility', x: -65, z: -96, width: 7, depth: 6, height: 2.1, color: 0x8b7655 },
    { id: 'north-hotel', kind: 'rowhouse', x: 42, z: -110, width: 55, depth: 28, height: 16, color: 0x65574e, accent: 0xddc299, sign: 'HARBOR HOTEL' },
    { id: 'northeast-power', kind: 'warehouse', x: 111, z: -110, width: 30, depth: 29, height: 11, color: 0x626b65, accent: 0x9db4a6 },
    { id: 'east-theatre', kind: 'club', x: 112, z: -41, width: 31, depth: 55, height: 14, color: 0x50444e, accent: 0x97cfc6, sign: 'THE PALACE' },
    { id: 'east-fishmarket', kind: 'warehouse', x: 111, z: 32, width: 29, depth: 42, height: 9, color: 0x65716a, accent: 0xbfb998, sign: 'FISH MARKET' },
    { id: 'east-receiving-crate', kind: 'container', x: 124, z: 60, width: 5, depth: 4, height: 2.8, color: 0x87613f },
    { id: 'dock-office', kind: 'office', x: -109, z: 101, width: 29, depth: 15, height: 5, color: 0x5d766f, accent: 0xc5ab6d, sign: 'HARBOR MASTER' },
    { id: 'dock-container-a', kind: 'container', x: -49, z: 101, width: 27, depth: 9, height: 5.4, color: 0x99613e },
    { id: 'dock-container-b', kind: 'container', x: -18, z: 104, width: 16, depth: 9, height: 3, color: 0x516f65 },
    { id: 'dock-container-c', kind: 'container', x: 36, z: 103, width: 34, depth: 10, height: 5.3, color: 0x506b71 },
    { id: 'dock-container-d', kind: 'container', x: 66, z: 103, width: 15, depth: 9, height: 3, color: 0x7d7548 },
    { id: 'dock-container-e', kind: 'container', x: 118, z: 102, width: 16, depth: 10, height: 4, color: 0x78513f },
    // East Quay: a distinct service district connected by all three existing cross streets.
    { id: 'crown-administration', kind: 'office', x: 201, z: -44, width: 52, depth: 42, height: 14, color: 0x85908a, accent: 0xd7bbb0, sign: 'CROWN PROPERTY' },
    { id: 'crown-depot', kind: 'warehouse', x: 200, z: -112, width: 54, depth: 24, height: 12, color: 0x5b6d72, accent: 0xd5aa74, sign: 'QUAY SERVICE DEPOT' },
    { id: 'east-electric', kind: 'warehouse', x: 271, z: -42, width: 28, depth: 56, height: 10, color: 0x606c70, accent: 0xc8c2a2, sign: 'QUAY ELECTRIC' },
    { id: 'east-warehousing', kind: 'warehouse', x: 271, z: 36, width: 28, depth: 52, height: 9, color: 0x6e6d5a, accent: 0xd4ab6e, sign: 'BRINE & SONS' },
    { id: 'east-dormitory', kind: 'rowhouse', x: 271, z: -112, width: 28, depth: 24, height: 14, color: 0x687571, accent: 0xb7c6a4 },
    { id: 'east-quay-container-a', kind: 'container', x: 190, z: 103, width: 36, depth: 10, height: 4.7, color: 0x57746e },
    { id: 'east-quay-container-b', kind: 'container', x: 264, z: 103, width: 38, depth: 10, height: 5.2, color: 0x926347 },
    // Low perimeter panels block movement but remain below the guard sight line.
    { id: 'crown-yard-north', kind: 'fence', x: 201.5, z: 11, width: 61, depth: .65, height: 1.4 },
    { id: 'crown-yard-east', kind: 'fence', x: 232, z: 40, width: .65, depth: 58, height: 1.4 },
    { id: 'crown-yard-west-north', kind: 'fence', x: 171, z: 17.5, width: .65, depth: 13, height: 1.4 },
    { id: 'crown-yard-west-south', kind: 'fence', x: 171, z: 53.5, width: .65, depth: 31, height: 1.4 },
    { id: 'crown-yard-south-west', kind: 'fence', x: 192, z: 69, width: 42, depth: .65, height: 1.4 },
    { id: 'crown-yard-south-east', kind: 'fence', x: 224, z: 69, width: 16, depth: .65, height: 1.4 },
    // These three stacks create actual blocked sight lines and two walkable approaches.
    { id: 'crown-cover-north', kind: 'container', x: 187, z: 23, width: 15, depth: 7, height: 3.2, color: 0x677d7b },
    { id: 'crown-cover-middle', kind: 'container', x: 193, z: 48, width: 13, depth: 8, height: 3.2, color: 0x8a6e4f },
    { id: 'crown-cover-south', kind: 'container', x: 219, z: 59, width: 17, depth: 6, height: 3.4, color: 0x596d7c },
    // Open-roof worker shelter. West and south openings are physically usable.
    { id: 'worker-shelter-north', kind: 'wall', x: 217, z: 18, width: 24, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-east', kind: 'wall', x: 229, z: 30, width: 1, depth: 24, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-west', kind: 'wall', x: 205, z: 26, width: 1, depth: 16, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-south-west', kind: 'wall', x: 210, z: 42, width: 10, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-south-east', kind: 'wall', x: 224, z: 42, width: 10, depth: 1, height: 3.3, color: 0xa4a795 },
    { id: 'worker-shelter-bench', kind: 'cover', x: 224, z: 22, width: 6, depth: 2, height: 1.0, color: 0x7b6850 },
    { id: 'worker-shelter-lockers', kind: 'cover', x: 227.5, z: 29, width: 1.1, depth: 5, height: 2.2, color: 0x607a72 },
  ],
};
