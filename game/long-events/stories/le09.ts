import type { RareDefinition } from '../../rare-types';
import { l, notice, type Script } from '../lines';

/** LE09 — A Place at the Table. Mara, the west apron of Highwater Gardens, Crown Hill. */
const APRON = { x: -372, z: -577 };
export const LE09: RareDefinition = {
  id: 'LE09', owner: 'mara', region: 'city', title: 'A Place at the Table', location: 'Highwater Gardens · west apron',
  at: APRON, radius: 55, episodes: 3, accent: 0x7a4a5a, contact: 'Esther Mott · staff organizer',
  cue: 'By the garden gate a woman is trying to fit a folding table into a wagon, and the man who drives it is defending the upholstery.',
  invitation: 'Help Esther set a table',
  directions: 'Park the two loaned cars, set out the furniture, then walk an arrival through to the table.',
  long: {
    revision: 1, followup: 300,
    cast: {
      esther: { name: 'Esther Mott', role: 'organizer', color: 0x5a4a6a, wardrobe: 'apron' },
      sabine: { name: 'Sabine Merrit', role: 'widow', color: 0x30343f, wardrobe: 'coat' },
      arlo: { name: 'Arlo Cates', role: 'contractor', color: 0x3a3d46, wardrobe: 'suit' },
      lotte: { name: 'Lotte Brandt', role: 'cook', color: 0x8a6a4c, wardrobe: 'apron' },
      femi: { name: 'Femi Adeyemi', role: 'porter', color: 0x4f5a7a, wardrobe: 'coat' },
      cass: { name: 'Cass Whitlow', role: 'laundress', color: 0x7a6a5a, wardrobe: 'overalls' },
      linus: { name: 'Linus Garrow', role: 'driver', color: 0x2a2e38, wardrobe: 'suit' },
    },
    chapters: [
      { title: 'The chairs are the invitation', place: 'Highwater Gardens', at: APRON, invitation: 'Help Esther set a table',
        directions: 'Park the two loaned cars, set out the furniture, then walk an arrival through to the table.',
        stages: ['cars', 'unload', 'test', 'seats', 'envelope', 'supper'] },
      { title: 'An unexpected guest', place: 'Highwater Gardens', at: APRON, invitation: 'Serve the practice supper',
        directions: 'Serve the table while you hear both accounts, then settle the money before anybody sits down for real.',
        stages: ['guest', 'serve', 'account', 'arlo', 'consent', 'settle'] },
      { title: 'Sit down', place: 'Highwater Gardens', at: APRON, invitation: 'Bring the guests in',
        directions: 'Collect the guests, serve the evening on the agreed terms, and make room for whoever is still coming.',
        stages: ['pickup', 'serve', 'late', 'revise', 'welcome', 'meal'] },
    ],
    outcomes: {
      collective_settlement: { title: 'Collective settlement', payout: 340,
        summary: 'The ledger went on the table. Wages and the envelope reconciled in the open, and the staff wrote the notice themselves.' },
      private_restitution: { title: 'Private restitution', payout: 300,
        summary: 'The balance went back quietly and the wages through payroll. Sabine and Esther still tell it differently.' },
      quiet_sponsorship: { title: 'Quiet sponsorship', payout: 420,
        summary: 'Gilt paid for the quiet, the linen and the card. Some of the staff took it. The empty chairs belong to the ones who did not.' },
      banquet_interrupted: { title: 'Banquet interrupted', payout: 0, terminal: true,
        summary: 'Mara left. The chairs went back in the wagon, the envelope stayed counted, and nobody pretended the evening happened.' },
      table_cleared: { title: 'Table cleared', payout: 0, terminal: true,
        summary: 'Someone was killed at the gardens. The table was cleared and the envelope was held, counted, for whoever has to settle it.' },
    },
  },
};

export const LE09_SCRIPT: Script = {
  // ── Chapter 1 ──
  'le09.v1.notice': [l('Linus', "Not in the wagon, Esther. That's real leather. A table leg goes through leather like gossip through a kitchen."),
    l('Esther', 'Then fold the seats and put a blanket down. Six plates, all the same size, and one chair nobody sits in. Who sits where comes after.')],
  'le09.v1.accept': [l('Esther', "You'll help? Good. This is for the people who carry the plates up there. Kitchen, laundry, the door, the cars. Once, we eat first.")],
  'le09.v1.blocked-counter': [notice('Esther', "Door, counter, me and a tray. One of us has to move, and I've worked here longest.")],
  'le09.v1.blocked-car': [notice('Esther', "There's a bumper in my path. Guests don't climb bumpers.")],
  'le09.v1.head': [notice('Esther', "Not the head. Nobody sits at the head. We've stood behind that chair long enough.")],
  'le09.v1.need-lotte': [notice('Lotte', "I've cooked for that view eleven years and only ever seen it through the hatch. Put me where I can look at it.")],
  'le09.v1.need-cass': [notice('Cass', "End chair, on the path side. My hip doesn't negotiate.")],
  'le09.v1.need-femi': [notice('Femi', "Next to Cass. I cover her Tuesdays. I'd like to see what she does with one.")],
  'le09.v1.offer-seat': [l('Esther', 'There is a place for you, if you want it. Or keep carrying. Both are honest.')],
  'le09.v1.docket': [notice('Supplier docket', "COULTER'S PROVISIONS · SUPPER FOR SIX · $180 · PAY ON COLLECTION. The hampers are on the counter.")],

  // ── Chapter 2 ──
  'le09.v2.return': [l('Esther', 'Same table, same chairs. Practice supper tonight, so we know where the spills go.')],
  'le09.v2.request': [l('Sabine', "You must be the organizer. I'm Sabine Merrit. I'd like to sit, if there's a chair. I didn't come for the speeches.")],
  'le09.v2.ledger': [notice("Esther's hours book", 'Six weeks, in her hand: hours worked, hours paid, initialled by each of them. Eighty hours unpaid at fifteen dollars: $1,200.')],
  'le09.v2.account': [l('Esther', "So it's written down. That isn't loyalty, Mrs. Merrit, it's twelve hundred dollars of hours. Gratitude's free. This isn't.")],
  'le09.v2.offer': [l('Arlo', "Hand me what's left, privately. The supper becomes an approved staff evening, and the wages go through payroll by Friday."),
    l('Arlo', "In return, nobody writes the word 'withheld' anywhere. That's the whole of my condition.")],
  'le09.v2.hush': [l('Arlo', "Or Gilt sponsors the evening. Proper chairs, linen, a card. Everyone is paid, and a little extra for their discretion.")],

  // ── Chapter 3 ──
  'le09.v3.recap': [l('Esther', "Evening. Everyone who said yes is coming. Lotte's cooking, and the others are at the office door. Bring them in the way we practised.")],
  'le09.v3.seat': [l('Linus', "Finished. Twelve hours, two airports and Mr. Cates. I'm not eating standing up behind anybody. Not tonight."),
    l('Esther', 'Then we move people. But we ask them first.')],

  // ── Endings ──
  'le09.end.collective_settlement': [l('Esther', 'There it is. Paid, written down, and every name that wanted to be there is there. Eat, all of you.')],
  'le09.end.private_restitution': [l('Esther', "Paid, quietly. She'll tell it her way and I'll tell it mine. The supper was real either way.")],
  'le09.end.quiet_sponsorship': [l('Esther', 'Lovely chairs. Lovely card. Count the empty places, Mara. They are the honest part.')],
  'le09.end.banquet_interrupted': [l('Esther', 'Then we fold it all up. Nobody pretends it happened.')],
  'le09.end.table_cleared': [l('Lotte', "Put the chairs away. Nobody's eating here tonight.")],
  'le09.return.collective_settlement': [notice('Lotte', "Table's out again Thursday. The notice is still up. Somebody added a line about the gravy.")],
  'le09.return.private_restitution': [notice('Femi', "Smaller table these days. Cass still won't call it settled, and she isn't wrong.")],
  'le09.return.quiet_sponsorship': [notice('The garden apron', 'A Gilt sponsor card lies face down in the gravel where the table stood. Nobody has picked it up.')],
  'le09.return.banquet_interrupted': [notice('The garden apron', 'Chalk marks for two parking bays and a table, half washed out by the sprinklers.')],
  'le09.return.table_cleared': [notice('The garden apron', 'Six folding chairs, stacked and chained to the garden railing.')],

  // ── Shared ──
  'le09.shared.leave': [l('Esther', 'Go if you have to. The chairs go back in the wagon, and the envelope stays counted.')],
  'le09.shared.violence': [l('Esther', 'Put that away. These people came here to sit down, not to duck.')],
  'le09.shared.return-silent': [notice('The garden apron', 'An empty folding chair stands by the railing, facing the city.')],
};
