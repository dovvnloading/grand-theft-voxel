/** Dimensions, temperament and palette shared by simulation and presentation. */
export type AnimalSpeciesId='raccoon'|'rat'|'dog'|'goose'|'deer'|'wolf'|'mouse'|'rabbit'|'cat'|'duck'|'pigeon'|'gull'|'crow'|'starling'|'sparrow'|'heron'|'oystercatcher'|'fox'|'squirrel'|'boar'|'cattle'|'sheep'|'goat'|'chicken'|'coyote'|'opossum'|'skunk'|'horse'|'pig'|'swan'|'owl'|'hawk'|'bat'|'frog'|'fish'|'snake';
export type AnimalFamily='raccoon'|'rodent'|'canine'|'feline'|'rabbit'|'squirrel'|'deer'|'livestock'|'boar'|'bird'|'waterfowl'|'wader'|'bat'|'frog'|'fish'|'snake';
export type AnimalTemperament='timid'|'defensive'|'territorial'|'guard'|'predator'|'passive';
export type AnimalAttackKind='bite'|'claw'|'peck'|'kick'|'charge';
export interface AnimalSpeciesDef {
  id:AnimalSpeciesId;name:string;family:AnimalFamily;width:number;length:number;height:number;radius:number;health:number;mass:number;
  walkSpeed:number;runSpeed:number;turnRate:number;colors:readonly [number,number,number];temperament:AnimalTemperament;
  fearDistance:number;defenseDistance:number;attackDamage:number;attackReach:number;windup:number;recovery:number;attackKind:AnimalAttackKind;
  canFly:boolean;canSwim:boolean;aquatic:boolean;nocturnal:boolean;stride:number;
}
type Options=Partial<Omit<AnimalSpeciesDef,'id'|'name'|'family'|'width'|'length'|'height'|'colors'>>;
function species(id:AnimalSpeciesId,name:string,family:AnimalFamily,width:number,length:number,height:number,colors:AnimalSpeciesDef['colors'],o:Options={}):AnimalSpeciesDef {
  return {id,name,family,width,length,height,colors,radius:Math.max(.12,width*.55),health:30,mass:10,walkSpeed:1.1,runSpeed:4.6,turnRate:4.2,temperament:'timid',fearDistance:7,defenseDistance:0,attackDamage:0,attackReach:length*.55+.4,windup:.65,recovery:1.3,attackKind:'bite',canFly:false,canSwim:false,aquatic:false,nocturnal:false,stride:Math.max(.25,length*.85),...o};
}
export const ANIMAL_SPECIES_LIST:readonly AnimalSpeciesDef[]=[
  species('raccoon','Raccoon','raccoon',.48,.96,.58,[0x777267,0x282b29,0xc8c2ac],{health:34,mass:9,walkSpeed:.85,runSpeed:4.4,temperament:'defensive',defenseDistance:1.5,attackDamage:11,nocturnal:true,attackKind:'claw'}),
  species('rat','Brown rat','rodent',.19,.48,.23,[0x6d5948,0x3b342f,0xac8678],{health:8,mass:.5,walkSpeed:.8,runSpeed:3.7,fearDistance:4.2,defenseDistance:.7,attackDamage:2,windup:.35,stride:.27}),
  species('dog','Dog','canine',.46,1.15,.85,[0x98724a,0x352d27,0xd5b986],{health:65,mass:27,walkSpeed:1.4,runSpeed:7.5,temperament:'guard',fearDistance:3,defenseDistance:4.4,attackDamage:14,windup:.72,recovery:1.5}),
  species('goose','Canada goose','waterfowl',.52,1.05,1.05,[0x938675,0x252e2a,0xede4cc],{health:28,mass:5,walkSpeed:.82,runSpeed:3.1,temperament:'territorial',fearDistance:5,defenseDistance:3.8,attackDamage:5,attackKind:'peck',canFly:true,canSwim:true}),
  species('deer','White-tailed deer','deer',.63,1.8,1.65,[0x98704b,0x514335,0xe8d5ac],{health:88,mass:75,walkSpeed:1.6,runSpeed:10.5,fearDistance:15,defenseDistance:1.7,attackDamage:18,attackKind:'kick',turnRate:3.6}),
  species('wolf','Grey wolf','canine',.57,1.55,1.1,[0x777c73,0x343c39,0xc4c1ad],{health:82,mass:43,walkSpeed:1.65,runSpeed:8.6,temperament:'predator',fearDistance:8,defenseDistance:18,attackDamage:18,windup:.82,recovery:1.75,nocturnal:true}),
  species('mouse','Mouse','rodent',.12,.27,.14,[0x8b8170,0x413a34,0xba9689],{health:4,mass:.08,walkSpeed:.65,runSpeed:2.9,fearDistance:3.2,stride:.18}),
  species('rabbit','Cottontail rabbit','rabbit',.33,.63,.51,[0x9e8b72,0x665547,0xe3d5b7],{health:16,mass:2,walkSpeed:.75,runSpeed:7,fearDistance:10,stride:.9}),
  species('cat','Cat','feline',.3,.78,.5,[0xa88355,0x493b2b,0xd9c3a0],{health:28,mass:5,walkSpeed:1,runSpeed:6.5,fearDistance:4,temperament:'defensive',defenseDistance:1.1,attackDamage:5,attackKind:'claw'}),
  species('duck','Mallard','waterfowl',.38,.72,.54,[0x887a60,0x31564a,0xc5bda2],{health:18,mass:1.4,walkSpeed:.7,runSpeed:2.7,canFly:true,canSwim:true,fearDistance:7}),
  species('pigeon','Rock pigeon','bird',.24,.39,.36,[0x879091,0x525b69,0xaaa79b],{health:9,mass:.35,walkSpeed:.58,runSpeed:2.3,canFly:true,fearDistance:4.4}),
  species('gull','Harbor gull','bird',.35,.7,.57,[0xe0ddca,0x75818a,0xccab59],{health:16,mass:1.1,walkSpeed:.82,runSpeed:3,canFly:true,fearDistance:5.5}),
  species('crow','American crow','bird',.28,.56,.48,[0x292e2c,0x171d1f,0x555d58],{health:13,mass:.5,walkSpeed:.75,runSpeed:2.8,canFly:true,fearDistance:6}),
  species('starling','Starling','bird',.17,.29,.27,[0x454a42,0x272d30,0xa38b51],{health:6,mass:.09,walkSpeed:.5,runSpeed:2.6,canFly:true,fearDistance:5}),
  species('sparrow','House sparrow','bird',.14,.24,.22,[0xa38c66,0x5e4d3c,0xc9b795],{health:4,mass:.05,walkSpeed:.45,runSpeed:2.3,canFly:true,fearDistance:4.4}),
  species('heron','Great blue heron','wader',.42,1.05,1.62,[0x9ba5a4,0x505e64,0xdbc78b],{health:30,mass:3,walkSpeed:.55,runSpeed:2.6,canFly:true,canSwim:true,fearDistance:11}),
  species('oystercatcher','Oystercatcher','wader',.25,.52,.48,[0xe3ddc7,0x242d2e,0xc8734d],{health:12,mass:.6,walkSpeed:.75,runSpeed:3.2,canFly:true,fearDistance:7}),
  species('fox','Red fox','canine',.33,1.15,.67,[0xb3703e,0x403831,0xe2c7a1],{health:35,mass:7,walkSpeed:1.3,runSpeed:7.7,fearDistance:12,nocturnal:true}),
  species('squirrel','Grey squirrel','squirrel',.22,.51,.36,[0x8b8c7a,0x575c51,0xc5c1a4],{health:10,mass:.5,walkSpeed:.72,runSpeed:4.7,fearDistance:5,stride:.48}),
  species('boar','Feral boar','boar',.68,1.45,.95,[0x594e3e,0x34352c,0xc3b99b],{health:110,mass:100,walkSpeed:1.1,runSpeed:7.5,temperament:'territorial',defenseDistance:7,attackDamage:27,attackKind:'charge',windup:1.15,recovery:2.2,turnRate:2.4}),
  species('cattle','Cattle','livestock',.9,2.4,1.75,[0x9b6a49,0x4b4033,0xe4d4b5],{health:180,mass:550,walkSpeed:.85,runSpeed:4.6,fearDistance:5,defenseDistance:1.7,attackDamage:30,attackKind:'kick',turnRate:1.8}),
  species('sheep','Sheep','livestock',.6,1.3,.98,[0xd0c4a5,0x625f4e,0xe1d7bb],{health:60,mass:65,walkSpeed:.9,runSpeed:4.7,fearDistance:7,defenseDistance:1.5,attackDamage:15,attackKind:'charge'}),
  species('goat','Goat','livestock',.47,1.2,1.02,[0x9a8a6c,0x4f4d42,0xd7c8a7],{health:55,mass:45,walkSpeed:1.05,runSpeed:5.4,temperament:'defensive',defenseDistance:1.6,attackDamage:12,attackKind:'charge'}),
  species('chicken','Chicken','bird',.3,.49,.48,[0xc0a477,0x62503a,0xae4a35],{health:12,mass:2.5,walkSpeed:.64,runSpeed:2.9,fearDistance:5}),
  species('coyote','Coyote','canine',.41,1.26,.88,[0x968c6d,0x4f5346,0xcabe9e],{health:55,mass:18,walkSpeed:1.4,runSpeed:8.1,fearDistance:13,defenseDistance:1.7,attackDamage:10,nocturnal:true}),
  species('opossum','Opossum','raccoon',.34,.83,.41,[0x8b8e81,0x4c554b,0xd8c9ad],{health:23,mass:5,walkSpeed:.55,runSpeed:2.7,fearDistance:6,defenseDistance:1,attackDamage:5,nocturnal:true}),
  species('skunk','Striped skunk','raccoon',.32,.83,.44,[0x30362f,0x202820,0xd9d7be],{health:24,mass:4,walkSpeed:.65,runSpeed:3.3,temperament:'defensive',defenseDistance:1.5,attackDamage:3,nocturnal:true}),
  species('horse','Horse','livestock',.82,2.65,2.1,[0x8a583e,0x332d28,0xc7b18b],{health:190,mass:500,walkSpeed:1.8,runSpeed:10,fearDistance:8,defenseDistance:2,attackDamage:31,attackKind:'kick',turnRate:2.2}),
  species('pig','Pig','boar',.69,1.48,.9,[0xbc9681,0x75604f,0xd0b09c],{health:90,mass:130,walkSpeed:.85,runSpeed:4.9,temperament:'defensive',defenseDistance:1.5,attackDamage:13}),
  species('swan','Swan','waterfowl',.67,1.5,1.55,[0xe4e1cc,0x6b7065,0xd39a57],{health:42,mass:11,walkSpeed:.68,runSpeed:3.3,temperament:'territorial',defenseDistance:4.6,attackDamage:8,attackKind:'peck',canFly:true,canSwim:true}),
  species('owl','Barn owl','bird',.32,.49,.61,[0xb8a47b,0x665c4b,0xe0d2b2],{health:18,mass:.7,walkSpeed:.5,runSpeed:2,canFly:true,nocturnal:true,fearDistance:9}),
  species('hawk','Red-tailed hawk','bird',.36,.66,.7,[0x907655,0x51483b,0xd2bc93],{health:24,mass:1.3,walkSpeed:.5,runSpeed:2.5,canFly:true,fearDistance:10}),
  species('bat','Little brown bat','bat',.2,.24,.15,[0x5e5048,0x332f2e,0x8c7561],{health:4,mass:.04,walkSpeed:2,runSpeed:6.5,canFly:true,nocturnal:true,fearDistance:4}),
  species('frog','Pond frog','frog',.17,.28,.15,[0x6b7954,0x374c36,0xb7ae72],{health:4,mass:.1,walkSpeed:.3,runSpeed:1.9,canSwim:true,fearDistance:3,stride:.55}),
  species('fish','Pond fish','fish',.14,.46,.18,[0x9ca17c,0x4b6e68,0xc1b987],{health:5,mass:.4,walkSpeed:.65,runSpeed:2,canSwim:true,aquatic:true,fearDistance:3}),
  species('snake','Grass snake','snake',.12,.98,.12,[0x7b8061,0x424d3c,0xb4ac80],{health:12,mass:1,walkSpeed:.6,runSpeed:2.6,fearDistance:5,defenseDistance:.7,attackDamage:3,stride:1.2}),
];
export const ANIMAL_SPECIES=Object.fromEntries(ANIMAL_SPECIES_LIST.map(s=>[s.id,Object.freeze(s)])) as Readonly<Record<AnimalSpeciesId,AnimalSpeciesDef>>;
