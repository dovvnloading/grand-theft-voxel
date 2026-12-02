import * as THREE from 'three';
import boards from '../art/flat-4/worn-oak.webp';
import concrete from '../art/flat-4/bay-concrete.webp';
import materials from '../art/flat-4/salvaged-surfaces.webp';
import prints from '../art/flat-4/vesper-print.webp';
import effects from '../art/flat-4/personal-effects.webp';
import windows from '../art/flat-4/breakwater-windows.webp';

import workshop from '../art/flat-4/workshop-surfaces.webp';

const files = { boards, concrete, materials, prints, effects, windows, workshop };
type Sheet = keyof typeof files;
type Cell = readonly [Sheet, number, number, number, number];
const cell = (sheet: Sheet, col = 0, row = 0, cols = 1, rows = 1): Cell => [sheet, col/cols, row/rows, 1/cols, 1/rows];
const cells = {
  boards: cell('boards'), concrete: cell('concrete'),
  pegboard: cell('workshop',0,0,2,2), lino: cell('workshop',1,0,2,2),
  doormat: cell('workshop',0,1,2,2), steelTread: cell('workshop',1,1,2,2),
  wallpaper: cell('materials',0,0,3,2), enamel: cell('materials',1,0,3,2), brick: cell('materials',2,0,3,2),
  rug: cell('materials',0,1,3,2), blanket: cell('materials',1,1,3,2), vinyl: cell('materials',2,1,3,2),
  fights: cell('prints',0,0,2,2), deadAir: cell('prints',1,0,2,2),
  bell: cell('prints',0,1,2,2), flood: cell('prints',1,1,2,2),
  jacket: cell('effects',0,0,3,2), map: cell('effects',1,0,3,2), gloves: cell('effects',2,0,3,2),
  takeout: cell('effects',0,1,3,2), rent: cell('effects',1,1,3,2), tickets: cell('effects',2,1,3,2),
  westWindow: ['windows', .12, .04, .45, .93], eastWindow: ['windows', .53, .03, .46, .93],
} satisfies Record<string, Cell>;
type Motif = keyof typeof cells;
type XYZ = [number, number, number];
type UVRect = readonly [number, number, number, number];
type Face = [XYZ, XYZ, XYZ, XYZ];
const full: UVRect = [0,0,1,1];

interface LoadingSheet { texture: THREE.Texture; users: Set<THREE.MeshStandardMaterial> }

/** The street and both rooms share one upload per sheet. Original geometry stays visible during loading. */
export class HomeArtLibrary {
  private sheets = new Map<Sheet, LoadingSheet>();
  private loader = new THREE.TextureLoader();

  material(sheet: Sheet): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: sheet === 'windows' ? .71 : .94,
      alphaTest: sheet === 'effects' ? .32 : 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mat.visible = false;
    const attach = (m: THREE.MeshStandardMaterial, tex: THREE.Texture) => {
      m.map = tex;
      if (sheet === 'windows') { m.emissiveMap = tex; m.emissive.setHex(0x9db8d4); m.emissiveIntensity = .52; }
      m.visible = true; m.needsUpdate = true;
    };
    let entry = this.sheets.get(sheet);
    if (!entry) {
      const users = new Set<THREE.MeshStandardMaterial>();
      const texture = this.loader.load(files[sheet], tex => {
        if (this.sheets.get(sheet)?.texture === tex) for (const m of users) attach(m,tex);
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      entry = { texture, users };
      this.sheets.set(sheet,entry);
    }
    entry.users.add(mat);
    if (entry.texture.image) attach(mat,entry.texture);
    return mat;
  }

  dispose(): void {
    for (const entry of this.sheets.values()) { entry.users.clear(); entry.texture.dispose(); }
    this.sheets.clear();
  }
}

interface Batch { positions: number[]; uvs: number[]; colors: number[]; indices: number[] }

/** Coordinates follow the corners of real surfaces. Paper, cloth and signage share draw calls by sheet. */
export class RoomSurfaces {
  private batches = new Map<Sheet, Batch>();
  constructor(private art: HomeArtLibrary) {}

  private face(motif: Motif, corners: Face, crop: UVRect, tint: number): void {
    const [sheet, left, top, width, height] = cells[motif];
    let batch = this.batches.get(sheet);
    if (!batch) { batch = {positions:[],uvs:[],colors:[],indices:[]}; this.batches.set(sheet,batch); }
    const first = batch.positions.length / 3, color = new THREE.Color(tint);
    const [u0,v0,u1,v1] = crop;
    const local = [[u0,v0],[u0,v1],[u1,v1],[u1,v0]];
    for (let i=0;i<4;i++) {
      batch.positions.push(...corners[i]); batch.colors.push(color.r,color.g,color.b);
      // Keep the mip footprint of small labels inside the printed piece.
      const u = .007 + .986*local[i][0], v = .007 + .986*local[i][1];
      batch.uvs.push(left+u*width, 1-top-v*height);
    }
    batch.indices.push(first,first+1,first+2,first,first+2,first+3);
  }

  private plane(id: Motif, x: number, y: number, z: number, w: number, h: number,
    pitch: number, yaw: number, roll: number, tint: number, crop: UVRect): void {
    const rotation = new THREE.Euler(pitch,yaw,roll,'YXZ');
    const corners: Face = [[-w/2,h/2,0],[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0]];
    for (const p of corners) {
      const v = new THREE.Vector3(...p).applyEuler(rotation);
      p[0]=x+v.x; p[1]=y+v.y; p[2]=z+v.z;
    }
    this.face(id,corners,crop,tint);
  }

  floor(id: Motif, x: number,y: number,z: number,w: number,d: number,turn=0,tint=0xffffff,crop: UVRect=full): void {
    this.plane(id,x,y,z,w,d,-Math.PI/2,turn,0,tint,crop);
  }
  wall(id: Motif, x: number,y: number,z: number,w: number,h: number,yaw=0,roll=0,tint=0xffffff,crop: UVRect=full): void {
    this.plane(id,x,y,z,w,h,0,yaw,roll,tint,crop);
  }

  quilt(x: number,y: number,z: number,w: number,d: number): void {
    const cols=12, rows=8;
    // Keep the cloth above the mattress until it passes the edge, then hang the hem down its sides.
    const point = (u:number,v:number): XYZ => {
      const onSide=u===0 || u===1, atFoot=v===1;
      const topU=THREE.MathUtils.clamp((u-1/cols)/(1-2/cols),0,1);
      const topV=Math.min(v/(1-1/rows),1);
      const fold=Math.sin(16*topU+4*topV)*.025+Math.sin(17*topV-5*topU)*.022;
      return [x+(topU-.5)*(w-.18)+(onSide?(u-.5)*.18:0),
        y+fold-(onSide||atFoot?.207+.024*Math.sin(u*17+v*10):0),
        z+(topV-.5)*d+(atFoot?.071:0)+.074*Math.sin(7*u)*Math.pow(1-v,5)];
    };
    for (let row=0;row<rows;row++) for (let col=0;col<cols;col++) {
      const a=col/cols,b=row/rows,c=(col+1)/cols,e=(row+1)/rows;
      this.face('blanket',[point(a,b),point(a,e),point(c,e),point(c,b)],[a,b,c,e],0xffffff);
    }
  }

  finish(root: THREE.Group): void {
    for (const [sheet,batch] of this.batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uvs,2));
      geo.setIndex(batch.indices); geo.computeVertexNormals(); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo,this.art.material(sheet));
      mesh.name = 'flat4-' + sheet; mesh.receiveShadow = true;
      root.add(mesh);
    }
    this.batches.clear();
  }
}