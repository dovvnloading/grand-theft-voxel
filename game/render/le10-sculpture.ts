/**
 * LE10: Veda Hask's sculpture as voxel blocks, in the bed's own frame (origin at the bed centre, y up from the bed surface,
 * +x the right flank, +z towards the tail). The flatbed dressing and the plinth display share it, so the piece the player
 * protected on the road is the one that stands in the yard. Its overhang matches the story's fixed envelope (le10-load).
 * `look` is form|pose|marks: full or open; reach, trail, fold or display; marks scrape, nick, slack, tags, bent, case,
 * outline, covered, tarp. A block is centre, size, colour, then an optional tilt: about z, or about x when its last field is 1
 * (a piece turned onto the trail keeps its braces leaning the right way).
 */
export type SculptureBlock = [number, number, number, number, number, number, number, number?, number?];

const STEEL_DARK = 0x3b3c3f, STEEL = 0x8f9296, BRIGHT = 0xc8cbcf, PAINT = 0x6e2f2c, PAINT_WORN = 0x7d3a35;
const PLATE = 0x57524c, WELD = 0x45423e, ASH = 0x8a6c50, ALU = 0xb4b8bc, CHALK = 0xe4dfd4, ENAMEL = 0x26272a;
const DIAL = 0xe9e6df, TAG = 0xe8e2d4, STRAP = 0x2e2f33, CASE = 0x4a4c50, CLOTH = 0xd9d3c7, CLOTH_FOLD = 0xc9c2b4;
const TARP = 0x5b574f, TARP_FOLD = 0x4c4943, ROPE = 0x7d776d;

export function sculptureBlocks(look: string): SculptureBlock[] {
  const [form = 'full', pose = 'reach', marksRaw = ''] = look.split('|');
  const marks = new Set(marksRaw.split(',').filter(Boolean));
  const out: SculptureBlock[] = [], piece: SculptureBlock[] = [];
  const b = (...v: SculptureBlock): void => { piece.push(v); };
  if (marks.has('case')) {
    // Veda's tool case, strapped down behind the cab: the returned tools ride in it, padded, latched.
    out.push([.35, .21, -1.72, 1.0, .42, .46, CASE], [.35, .43, -1.72, 1.02, .03, .48, STEEL_DARK], [.35, .46, -1.72, .26, .04, .06, STRAP]);
    for (const x of [-.02, .72]) out.push([x, .3, -1.96, .07, .06, .02, STEEL]);
    out.push([.35, .21, -1.72, 1.06, .025, .06, STRAP], [.35, .21, -1.72, .06, .025, .52, STRAP]);
  }
  if (!form) return out;
  if (marks.has('covered') || marks.has('tarp')) {
    // The dust sheet before the unveiling, pale and falling in folds over the arm; or a roped tarpaulin over a piece nobody
    // will put up, its custody tags still hanging out from under the hem.
    const tarp = marks.has('tarp'), cloth = tarp ? TARP : CLOTH, fold = tarp ? TARP_FOLD : CLOTH_FOLD;
    const reach = form === 'open' ? 1.75 : 2.4, deep = form === 'open' ? .5 : 1.0;
    out.push([-.075, 1.15, 0, 2.05, 2.3, 1.5, cloth], [0, 2.55, 0, 1.4, .5, 1.1, cloth]);
    out.push([(.95 + reach) / 2, 1.0, 0, reach - .95, .5, deep, cloth], [reach - .1, .68, 0, .2, .64, deep, cloth]);
    for (const z of [-.5, 0, .5]) out.push([-.075, 1.0, z, 2.07, .05, .04, fold]);
    out.push([0, .06, 0, 2.3, .05, 1.8, fold]);
    if (tarp) for (const y of [.5, 1.7]) out.push([-.075, y, 0, 2.09, .03, 1.53, ROPE]);
    if (marks.has('tags')) out.push([reach - .05, .4, deep / 2 + .02, .1, .14, .01, TAG], [-1.11, .3, .5, .01, .15, .1, TAG]);
    return out;
  }
  // Turntable cradle and Veda's oxblood column.
  b(0, .05, 0, 1.7, .1, 1.7, STEEL_DARK);
  for (const x of [-.75, .75]) for (const z of [-.75, .75]) b(x, .12, z, .12, .06, .12, STEEL);
  b(0, .7, 0, .62, 1.2, .62, PAINT); b(0, 1.33, 0, .7, .08, .7, STEEL_DARK);
  b(-.05, 1.75, .05, .48, .8, .48, PAINT); b(0, 2.21, 0, .56, .12, .56, STEEL_DARK);
  // Donated scrap from the Kessel Street works: the counterweight foot of offcut plate, welded broken hand tools, and a crest
  // of saw blades. None of it comes off.
  b(-.78, .24, .1, .55, .28, 1.3, PLATE); b(-.78, .43, .1, .45, .1, 1.1, PLATE);
  for (const z of [-.5, .1, .7]) b(-.505, .3, z, .012, .26, .03, WELD);
  b(-.33, .9, .2, .04, .5, .06, STEEL_DARK); b(-.33, 1.17, .2, .14, .07, .1, STEEL_DARK);
  b(.33, .62, -.15, .04, .44, .05, STEEL_DARK); b(.33, .86, -.15, .12, .08, .1, STEEL_DARK);
  b(-.1, 1.0, -.33, .3, .05, .04, STEEL); b(.12, 1.55, -.3, .05, .35, .04, PLATE);
  for (let i = 0; i < 5; i++) {
    const x = -.34 + i * .17, y = 2.32 + i * .1, z = -.08 + (i % 2) * .14;
    b(x, y, z, .6, .03, .6, STEEL);
    for (const dx of [-.3, .3]) for (const dz of [-.3, .3]) b(x + dx, y, z + dz, .07, .05, .07, BRIGHT);
  }
  const open = form === 'open', bent = marks.has('bent');
  // The arm: root, Veda's inner frame member and the pinned joint, at 2.1 to 2.35 m above the street.
  b(.45, 1.0, 0, .3, .36, .36, STEEL_DARK);
  b(.875, 1.0, 0, .55, .22, .22, PAINT);
  b(1.2, 1.0, 0, .2, .34, .34, STEEL_DARK, bent ? .2 : 0);
  if (open) {
    // Her own end: a forked hand, the frame she welded before anybody gave her a tool.
    for (const z of [-.17, .17]) b(1.47, 1.0, z, .32, .12, .08, PAINT);
    b(1.32, 1.0, 0, .1, .14, .42, PAINT);
    // A nick where the hand met something on the road: bright steel through the oxblood.
    if (marks.has('nick')) { b(1.635, 1.0, .17, .012, .1, .07, BRIGHT); b(1.56, 1.065, -.17, .14, .012, .05, BRIGHT); }
    if (marks.has('outline')) {
      // Where the tools hung: chalk silhouettes of a dial gauge and a level, so the absence reads as a fact.
      for (const [x, y, w, h] of [[.4, 1.2, .5, .03], [.4, .95, .5, .03], [.16, 1.075, .03, .28], [.64, 1.075, .03, .28]] as const) b(x, y, .312, w, h, .006, CHALK);
      b(.0, .5, .312, .62, .03, .006, CHALK); b(0, .58, .312, .62, .03, .006, CHALK);
    }
  } else {
    const fold = pose === 'fold';
    // Outer arm: folded back along the bed, or out past the flank to Ines Corr's level, clamped across its end.
    if (fold) {
      b(.95, 1.02, .55, .2, .2, .85, PAINT); b(1.2, 1.32, 0, .06, .3, .06, STEEL);
      b(.72, 1.1, .7, .08, .09, .9, ALU);
      if (marks.has('scrape')) b(1.056, 1.02, .55, .012, .16, .5, BRIGHT);
    } else {
      b(1.725, 1.02, 0, .85, .2, .2, PAINT); b(1.2, 1.0, 0, .06, .5, .06, STEEL);
      b(2.2, 1.14, 0, .08, .09, .9, ALU); for (const z of [-.2, .2]) b(2.2, 1.06, z, .14, .12, .06, STEEL_DARK);
      b(2.24, 1.19, .3, .005, .02, .1, ENAMEL);
      if (marks.has('scrape')) { b(2.27, 1.02, 0, .012, .16, .5, BRIGHT); b(2.15, .93, .02, .3, .012, .2, BRIGHT); b(2.245, 1.14, -.3, .012, .06, .25, BRIGHT); }
    }
    // Tavian Fen's dial bore gauge bracing the joint: painted over, its filed ash handle worn through to the wood and his
    // stamp. Bent through when the joint was wrenched.
    if (bent) { b(.8, .82, .17, .55, .05, .05, PAINT_WORN, .45); b(1.25, .9, .17, .5, .05, .05, PAINT_WORN, -.3); }
    else b(1.05, .865, .17, 1.01, .05, .05, PAINT_WORN, .168);
    b(.6, .8, .17, .14, .14, .06, PAINT_WORN); b(.6, .8, .201, .1, .1, .004, DIAL); b(.6, .82, .205, .01, .06, .003, ENAMEL);
    b(1.6, .96, .17, .22, .07, .07, PAINT_WORN, .168); b(1.64, .965, .207, .09, .05, .004, ASH); b(1.64, .965, .21, .05, .012, .003, ENAMEL);
    if (marks.has('tags')) { b(1.58, .8, .23, .1, .14, .01, TAG); b(1.58, .89, .23, .005, .06, .005, STRAP); b(2.2, .92, .46, .1, .14, .01, TAG); b(-.78, .5, .78, .12, .15, .01, TAG); }
  }
  // Trail: turned a quarter on the cradle and run back along the bed rails, so the arm hangs over the tail.
  const trail = pose === 'trail';
  for (const [x, y, z, w, h, d, color, angle = 0] of piece) {
    out.push(trail ? [-z, y, x + 1.64, d, h, w, color, angle ? -angle : 0, 1] : [x, y, z, w, h, d, color, angle]);
  }
  if (pose !== 'display') {
    // Two ratchet straps over the cradle, down to the bed rails. One creeps when it was driven too hard.
    const slack = marks.has('slack'), shift = trail ? 1.64 : 0;
    for (const z of [-.55, .55]) {
      out.push([0, .12, z + shift, 2.36, .02, .06, STRAP]);
      for (const x of [-1.18, 1.18]) out.push([x, -.05, z + shift, .02, .25, .06, STRAP]);
    }
    if (slack) out.push([1.24, -.32, .55 + shift, .02, .42, .06, STRAP], [.6, .16, .62 + shift, 1.0, .02, .05, STRAP]);
  }
  return out;
}
