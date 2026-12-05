import type { RareDefinition } from '../../rare-types';
import { l, notice, type Script } from '../lines';

/** LE12 — The Jackpot Nobody Wanted. Mara, the south end of Lantern Court and Blue Hour Arcade, Blackglass. */
const TABLE = { x: 520, z: -685.5 }, ARCADE = { x: 460.2, z: -513.4 };
export const LE12: RareDefinition = {
  id: 'LE12', owner: 'mara', region: 'city', title: 'The Jackpot Nobody Wanted', location: 'Lantern Court · south end',
  at: TABLE, radius: 46, episodes: 3, accent: 0x7d4a6e, contact: 'Mavis Dorr · table host',
  cue: "At a three-lane token table in the south end of Lantern Court, a winner pushes a prize envelope back across the cloth. The host says it's worth more than cash.",
  invitation: "Sit in at Mavis's table",
  directions: 'Help set the table, learn the open rules, play round one, and read the prize before anybody takes it.',
  long: {
    revision: 1, followup: 300,
    cast: {
      mavis: { name: 'Mavis Dorr', role: 'table host', color: 0x6d3f5c, wardrobe: 'coat' },
      claudia: { name: 'Claudia Rane', role: 'repairer', color: 0x6b5d4f, wardrobe: 'overalls' },
      felix: { name: 'Felix Hume', role: 'retired bookmaker', color: 0x4f4438, wardrobe: 'suit' },
      winner: { name: 'Nell Avery', role: "the evening's winner", color: 0x7f6a74, wardrobe: 'hood' },
    },
    chapters: [
      { title: 'Put a name to the prize', place: 'Lantern Court · south end', at: TABLE, invitation: "Sit in at Mavis's table",
        directions: 'Help set the table, learn the open rules, play round one, and read the prize before anybody takes it.',
        stages: ['set', 'rules', 'round', 'card', 'lamp', 'custody', 'close'] },
      { title: 'The house has an account', place: 'Blue Hour Arcade · east forecourt', at: ARCADE, settles: TABLE, invitation: 'Meet Felix outside Blue Hour Arcade',
        directions: "Go through the three claim cards with Felix, see what Claudia's work is worth, then play round two at the table and arrange the final meeting.",
        stages: ['accounts', 'walk', 'stake', 'round', 'prize', 'arrange'] },
      { title: "The collector's chair", place: 'Lantern Court · south end', at: TABLE, invitation: 'Take the house at the final table',
        directions: 'Take the house, offer one authorized prize face up, honour whatever is won and accepted, settle the book, and decide about the chair.',
        stages: ['recap', 'house', 'offer', 'play', 'handover', 'settle', 'chair'] },
    ],
    outcomes: {
      void_house_claims: { title: 'House claims voided', payout: 300,
        summary: 'Mavis struck the claims she authorized in front of the court. The book is thin, the cancelled stubs went back to the people named on them, and the debt that remains was acknowledged out loud.' },
      fair_settlement: { title: 'Fair settlement', payout: 400,
        summary: 'Every account was reconciled with the person it names: credits against claims, payments counted, the duplicate fee struck. Mavis keeps the legitimate balance, and a fair-terms placard hangs on her board.' },
      take_the_book: { title: 'Took the book', payout: 480,
        summary: "Mara bought Mavis's collection book with every unresolved claim in it. Nothing in it collects itself; every name in it is now hers to answer for." },
      table_folded: { title: 'Table folded', payout: 0, terminal: true,
        summary: 'Mara left. The table folded early; every claim stays where it was last held, and nobody collected anything.' },
      claims_held: { title: 'Claims held', payout: 0, terminal: true,
        summary: 'Someone was killed. The table closed and every claim is held exactly as it stood. Nobody inherits anything tonight.' },
    },
  },
};

export const LE12_SCRIPT: Script = {
  // ── Discovery ──
  'le12.v1.notice': [l('Felix', "First time I've seen a jackpot look worried."),
    l('Felix', "Tell me, Mavis. If the prize is worth more than cash, why don't you ever keep one?"),
    l('Mavis', "Because I'm the house, Felix. The house gives.")],
  // ── Chapter 1 ──
  'le12.v1.accept': [l('Mavis', 'Congratulations. Read the prize before you take it.'),
    l('Mavis', "The tokens are the table's. Nobody here stakes a dollar. Win a round and I offer you a prize, and taking it is a separate yes. Nothing changes hands because you played.")],
  'le12.v1.set': [notice('The table', 'You and Mavis carry the lane table out to its chalk marks: clear of the stall counters, clear of the walkers, a long way from the supper queue.')],
  'le12.v1.trays': [notice('Token trays', 'Three trays: the house, the player and the prize. Each side gets exactly one token each of 1, 2 and 3.')],
  'le12.v1.rules': [notice('The open rules', 'Three lanes. Each side lays its 1, 2 and 3 face up, one per lane. The higher token takes the lane; a tie takes nothing. Two lanes win the round. The house lays first, and you can change your mind until you commit.')],
  'le12.v1.demo': [notice('Demonstration', 'Felix lays 2, 3, 1 across lanes A, B and C: one of each token, one per lane. Legal.')],
  'le12.v1.house': [notice('Round one', 'Mavis lays the house tokens face up: lane A 2, lane B 3, lane C 1. Your 1, 2 and 3 come out of the player tray into lanes A, B and C. Swap them between lanes, then commit.')],
  'le12.v1.card': [notice('The prize card', "An account card out of the house book: Claudia Rane owes the house $120, lent in March for parts. Finite, no interest, signed by both. You won it. Holding it is a separate yes.")],
  'le12.v1.card-lost': [notice('The prize card', "What the round was for: an account card naming Claudia Rane, $120 owed to the house. You didn't win it, so it stays in Mavis's book.")],
  'le12.v1.claudia-in': [notice('Claudia Rane', 'A woman in work overalls comes up the alley with a signal lamp under her arm, its new lens still taped.')],
  'le12.v1.bench': [l('Claudia', 'Not in front of the table. People hear numbers and stop hearing anything else.'),
    l('Claudia', "Three evenings on that lamp. New socket, new lens seal, a switch that doesn't bite. Seventy dollars, quoted and agreed. She's had it a week.")],
  'le12.v1.inspect': [notice('The lamp', "Careful work: a new socket, the lens resealed, the switch rewired and tagged. Claudia's invoice is tied to the base: $70, agreed with Mavis Dorr, unpaid.")],
  'le12.v1.mount': [notice('Working position', 'The lamp goes back on its post at the end of the table. It lights on the first try.')],
  'le12.v1.close': [notice('Lantern Court', 'The signal lamp burns at the end of the table, beside a name nobody has settled.')],
  // ── Chapter 2 ──
  'le12.v2.return': [l('Felix', 'Three cards. Three different animals. Mavis keeps them in one book so they look like one debt.'),
    l('Felix', "Read them like I used to read a form card. Who owes, who's owed, and what's been paid that nobody wrote down.")],
  'le12.v2.c1': [notice('Card C1 · Claudia Rane', "$120 owed to the house, lent in March for parts. Separately, the house owes Claudia $70 for the signal lamp. Set against each other they would leave $50, but only if both of them agree. Mavis can release her claim; Claudia controls her credit.")],
  'le12.v2.c2': [notice('Card C2 · Felix Hume', "$90 lent; $30 repaid, and the payment is written in Mavis's own hand. The valid balance is $60. Felix can dispute a mistake, not an acknowledged balance.")],
  'le12.v2.c3': [notice('Card C3 · service fee', 'A second charge against Claudia Rane: $40 for the same parts order already inside C1. Mavis can correct it. Anyone who takes it knowingly takes the dispute with it.')],
  'le12.v2.account': [l('Felix', "So. Claudia owes a hundred and twenty and is owed seventy. That's two debts, not one, until they both shake on it. I owe sixty. Fair. And the forty is the same parts order charged twice.")],
  'le12.v2.walk': [notice('Back to the table', 'Felix and Claudia will meet you at the table in Lantern Court. Mavis has round two laid out.')],
  'le12.v2.house': [notice('Round two', 'Mavis lays the house tokens face up: lane A 1, lane B 3, lane C 2. Your tokens start in order again. Swap them, then commit.')],
  'le12.v2.authority': [l('Mavis', "For the last round you can offer one card from my book. One. I'll write down which.")],
  'le12.v2.promise': [notice('The appointment', 'The final table is set for a later night: the same chalk marks, the same three cards, and Mara at the house.')],
  // ── Chapter 3 ──
  'le12.v3.recap': [l('Felix', "Court! Tonight the house is Mara. She offers one prize, she lays her tokens face up first, and whoever plays her plays with their eyes open.")],
  // Claudia asked for the card number, not her name, so the announcement and the handover keep it off.
  'le12.v3.none': [notice('The house round', 'There is no authorized prize left to offer. The scheduled round is settled as declined. There is no fourth round.')],
  'le12.v3.chair': [l('Felix', "The collector's chair. Sit in it, hand it back, or leave it empty. Everybody's watching which.")],
  'le12.v3.sit': [notice("The collector's chair", "Mara sits in the collector's chair at the house end of the table.")],
  'le12.v3.give': [notice("The collector's chair", 'Mara pushes the chair back to Mavis.')],
  'le12.v3.empty': [notice("The collector's chair", 'Mara leaves the chair empty at the house end of the table.')],
  // ── Endings and returns ──
  'le12.end.void_house_claims': [l('Claudia', 'Thinnest book in Blackglass. I could get used to looking at it.')],
  'le12.end.fair_settlement': [l('Mavis', "Fair terms. It'll cost me the customers who liked it the other way. Let it.")],
  'le12.end.take_the_book': [l('Felix', 'Look at you with the book. I had one like it. It gets heavier every year whether you open it or not.')],
  'le12.end.take_the_book.broken-claudia': [l('Claudia', "You won't see me at a table you run. Not for a dollar, not for my own paper.")],
  'le12.end.take_the_book.broken-felix': [l('Felix', "Keep the book. Keep my card. Just don't ask me to play you again.")],
  'le12.end.table_folded': [l('Mavis', "Folded. Nobody collects a thing tonight, and nobody's name moves an inch.")],
  'le12.end.claims_held': [notice('Lantern Court', 'The table is closed. Every claim is held exactly as it stood, and nobody inherits anything.')],
  'le12.return.void_house_claims': [notice('Claudia', "The lamp's still on. I check it on my way past. Habit.")],
  'le12.return.fair_settlement': [notice('Mavis', 'Fair terms, Mara. People read the placard before they sit down now. Fewer of them sit.')],
  'le12.return.take_the_book': [notice('Felix', 'Still carrying it? Nobody pays you just for holding paper. Ask me how I know.')],
  'le12.return.take_the_book.broken-claudia': [notice('Claudia', "No. I don't play at your table.")],
  'le12.return.take_the_book.broken-felix': [notice('Felix', "Not at your table, Mara. I know a house smile when I see one.")],
  'le12.return.table_folded': [notice('Lantern Court', 'The chalk marks for the lane table are still on the paving at the south end of the court. Nobody has set it up since.')],
  'le12.return.claims_held': [notice('Lantern Court', 'The claim board stands folded against the rowhouse wall. Every card is where it was the night the table closed.')],
  // ── Shared ──
  'le12.shared.leave': [l('Mavis', 'If you go now, the table folds. Every card stays exactly where it is.')],
  'le12.shared.violence': [l('Mavis', 'Put that away. Nothing on this table is won with that, and nothing is forgiven with it either.')],
  'le12.shared.casualty': [notice('Lantern Court', 'Someone is down. The table stops; every card stays where it lies.')],
  'le12.shared.return-silent': [notice('Lantern Court', 'The lane table stands folded against the rowhouse wall. The signal lamp is dark.')],
};
