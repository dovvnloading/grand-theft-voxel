import type { AnimalSpeciesId } from './animal-catalog';

export interface AnimalHabitat {
  id:string;speciesId:AnimalSpeciesId;x:number;z:number;count:number;roam:number;
  region:'city'|'county';ownerId?:string;guard?:boolean;rareIllness?:boolean;
  water?:boolean;air?:boolean;bounds?:{minX:number;maxX:number;minZ:number;maxZ:number};
}
const city=(id:string,speciesId:AnimalSpeciesId,x:number,z:number,count:number,roam=8,extra:Partial<AnimalHabitat>={}):AnimalHabitat=>({id,speciesId,x,z,count,roam,region:'city',...extra});
const county=(id:string,speciesId:AnimalSpeciesId,x:number,z:number,count:number,roam=16,extra:Partial<AnimalHabitat>={}):AnimalHabitat=>({id,speciesId,x,z,count,roam,region:'county',...extra});

/** These are habitat centres. Collision-validated slots are selected at activation.
 * K06's named ram stays in its authored encounter; the ordinary sheep never proxy it. */
export const ANIMAL_HABITATS:readonly AnimalHabitat[]=[
  city('rook-yard-dog','dog',-68,43,1,5,{ownerId:'rook-venn'}),
  city('rook-rats','rat',-26,34,3,5),city('starter-gulls','gull',-69,86,3,9),
  city('mercer-raccoon','raccoon',16,48,1,7,{rareIllness:true}),
  city('mercer-cat','cat',18,34,1,6,{ownerId:'mercer-diner'}),
  city('quay-pigeons','pigeon',82,67,5,11),city('quay-crows','crow',209,66,3,12),
  city('ferry-gulls','gull',-350,69,5,18),city('brine-rats','rat',425,71,3,9),
  city('market-mice','mouse',-29,-172,3,5),city('market-cat','cat',-54,-174,1,7,{ownerId:'canal-market'}),
  city('market-pigeons','pigeon',-11,-170,5,10),city('sutter-raccoons','raccoon',51,-329,2,9),
  city('sutter-dog','dog',25,-335,1,7,{ownerId:'sutter-court'}),city('memorial-sparrows','sparrow',-186,-251,4,9),
  city('clinic-squirrel','squirrel',-344,-251,2,8),city('low-ward-opossum','opossum',-101,-248,1,8),
  city('scrap-guard','dog',506,-174,1,10,{ownerId:'quinn-scrapworks',guard:true}),
  city('freight-rats','rat',342,-328,4,10),city('freight-raccoons','raccoon',372,-332,2,10),
  city('union-crows','crow',211,-250,3,12),city('union-cat','cat',184,-252,1,6,{ownerId:'union-garage'}),
  city('civic-pigeons','pigeon',-185,-490,6,13),city('archive-starlings','starling',-343,-413,5,13),
  city('radio-sparrows','sparrow',53,-490,4,10),city('gardens-rabbits','rabbit',-344,-570,3,12),
  city('gardens-squirrels','squirrel',-379,-571,3,12),city('crown-dog','dog',-184,-650,1,6,{ownerId:'crown-gardener'}),
  city('title-sparrows','sparrow',24,-651,4,9),city('palace-pigeons','pigeon',296,-569,4,10),
  city('lantern-raccoons','raccoon',508,-650,2,10,{rareIllness:true}),city('lantern-rats','rat',534,-652,3,7),
  city('blue-hour-cat','cat',423,-492,1,6,{ownerId:'blue-hour-arcade'}),city('blackglass-bats','bat',352,-488,3,18,{air:true}),
  county('heron-dog','dog',789,-306,1,6,{ownerId:'heron-household'}),county('heron-rabbits','rabbit',838,-350,3,13),
  county('heron-skunk','skunk',845,-380,1,13),county('heron-opossum','opossum',773,-365,1,10),
  county('mill-cats','cat',1077,-498,1,8,{ownerId:'mill-row'}),county('mill-mice','mouse',1038,-494,3,5),
  county('latchford-pigeons','pigeon',1539,-326,5,11),county('latchford-dog','dog',1558,-342,1,7,{ownerId:'latchford-feed'}),
  county('orchard-deer','deer',895,-645,3,24),county('orchard-rabbits','rabbit',865,-628,3,14),
  county('orchard-fox','fox',941,-636,1,22),county('orchard-squirrels','squirrel',887,-605,2,14),
  county('orchard-starlings','starling',927,-630,5,16),
  county('mere-geese','goose',898,-54,6,17,{water:true}),county('mere-ducks','duck',905,-60,5,15,{water:true}),
  county('mere-fish','fish',903,-55,5,13,{water:true}),county('mere-frogs','frog',888,-45,3,8,{water:true}),
  county('mere-swan','swan',917,-56,1,12,{water:true}),
  county('fen-geese','goose',1225,-682,5,14,{water:true}),county('fen-herons','heron',1191,-681,2,9,{water:true}),
  county('fen-ducks','duck',1224,-677,4,15,{water:true}),county('fen-snake','snake',1181,-681,1,9),
  county('flats-oystercatchers','oystercatcher',745,-595,8,18),county('south-oystercatchers','oystercatcher',744,-86,5,16),
  county('landing-gulls','gull',750,-572,4,16),county('drain-heron','heron',1683,-501,1,8),
  county('pinebreak-deer','deer',1544,-700,3,23),county('pinebreak-wolves','wolf',1625,-721,4,45),
  county('pinebreak-boar','boar',1493,-707,1,25),county('pinebreak-owl','owl',1602,-701,1,22,{air:true}),
  county('ridge-hawk','hawk',1340,-701,1,25,{air:true}),county('ridge-coyote','coyote',1315,-724,1,23),
  county('kiln-bats','bat',821,-719,4,23,{air:true}),county('kiln-fox','fox',787,-722,1,22),
  county('elms-stock','cattle',1275,-113,4,13,{ownerId:'three-elms',bounds:{minX:1258,maxX:1297,minZ:-126,maxZ:-98}}),
  county('elms-hens','chicken',1224,-98,5,9,{ownerId:'three-elms'}),county('elms-cat','cat',1191,-129,1,7,{ownerId:'three-elms'}),
  county('elms-dog','dog',1234,-132,1,8,{ownerId:'three-elms'}),county('elms-mice','mouse',1189,-102,3,7),
  county('elms-pigs','pig',1238,-86,2,7,{ownerId:'three-elms'}),
  county('fold-flock','sheep',1676,69,5,10,{ownerId:'east-head-fold',bounds:{minX:1666,maxX:1687,minZ:60,maxZ:78}}),
  county('fold-goats','goat',1643,78,2,9,{ownerId:'east-head-fold'}),
  county('dairy-stock','cattle',1396,-58,3,12,{ownerId:'rook-beck'}),county('dairy-dog','dog',1350,-63,1,7,{ownerId:'rook-beck'}),
  county('hay-deer','deer',1167,17,2,25),county('drove-deer','deer',1088,-148,2,23),county('hay-rabbits','rabbit',1141,43,3,18),
  county('hay-horse','horse',1210,65,1,14,{ownerId:'lower-hay'}),county('hay-crows','crow',1196,37,3,19),
  county('allotment-rabbits','rabbit',1601,-115,3,12),county('allotment-sparrows','sparrow',1585,-104,4,12),
];
