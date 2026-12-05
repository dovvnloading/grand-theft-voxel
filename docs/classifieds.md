# The Classifieds — used cars, private sales and auctions

> **VESPER BAY EVENING REGISTER · MOTOR CLASSIFIEDS**

The Evening Register prints a motor classifieds page every evening at 17:00 city time. Six private sellers advertise six specific cars from across Vesper Bay and, once the county is open, Bellwether County. Every advertised car is one physical vehicle from the production catalogue: a model, a year, a paint, a factory trim, a real odometer, a real mechanical condition, an asking price and a history. You read the ad, drive to the address, meet the seller, look the car over, take it for a drive and decide whether it is worth the money.

The page connects three systems that already exist:

- **Honest Appraisal (M09)** taught inspection: the body, the engine and the stamp tell you what a car really is.
- **The Last Lot (K05)** taught that a price is a conversation.
- **Bell Auto** owns persistent cars: storage, repair, paint and parts.

The classifieds turn those into an ongoing vehicle economy. A car bought from the paper becomes a titled personal car in the Bell Auto collection. It can be restored, kept, collected or advertised again.

## Scope

| Owner's build scope | Delivered as |
| --- | --- |
| Six rotating listings | Six slots on the page. Each ad runs one to three evening editions, can sell to someone else before you get there, and is replaced at the next edition. |
| Three seller personalities | **Keepers** (honest, fair, know their car), **Hustlers** (curbstoners: wound-back odometers, hidden accident repairs, flood cars, borrowed log books) and **Hard-up sellers** (honest, cheap, in a hurry, and easy to take advantage of). Twelve named sellers, four of each. |
| Used-car valuation | One market model shared by sellers, private buyers, the dealer and the breaker: model, age, true distance, mechanical and body condition, history, factory trim and fitted parts. |
| Resale | Advertise a titled car stored at Bell Auto and take offers from private buyers and collectors, or trade it to Tess Bell for a quick, low offer. Untitled street registrations go to the breaker. |
| One classifieds interface | The Evening Register page: the six ads, your circled ad and route, the visit sheet (inspection notes, test drive, negotiation, purchase), your ads and offers, the personal column and the collector's register. |
| Reuse the actual vehicle catalogue | Every ordinary road car Bell Auto can keep (80 catalogue models) can appear in the paper. The physical car, its trim and its damage are the same objects the street uses. |

## A car you can believe in (or not)

### The ad

Each ad is set in the seller's voice. Keepers write precise, modest copy and mention faults. Hustlers write in capitals and exclamation marks and make claims (low miles, one owner, no accidents, rare trim). Hard-up sellers explain why they are selling.

The page shows a halftone photograph rendered from the physical car with its paint, trim and visible damage. Prices follow the period: Hustlers like $2,995.

### The visit

Circle an ad to route to the address. The car is parked at the curb with a FOR SALE card in the window, and the seller waits beside it. Any listed car you happen to drive past is there, too.

Walk around the car to inspect it. Each point takes a moment and adds a line to your notes:

| Point | What it can reveal |
| --- | --- |
| Engine bay (front) | Engine wear, smoke, leaks, flood silt |
| Driver side / passenger side | Panel gaps, overspray and filler from an undisclosed accident, tire tread on that side |
| Rear | Rear panel, exhaust smoke, water staining in the spare-wheel well |
| Cabin | The odometer reading against pedal and seat wear; whether trim badges are factory or glued on |
| The papers (ask the seller) | Owners, service stamps (the true distance), the name in the log book, fleet history |

### The test drive

The seller rides along. A worn engine feels flat, bald tires slide, a bent suspension pulls. What you feel is the actual car: the damage model drives it. Bring it back to the curb and step out; the seller charges for any new damage. Drive off with it and the seller reports the car stolen.

### The deal

Make offers in $25 steps. Each personality responds differently. Keepers meet a fair offer and acknowledge real faults. Hustlers deny everything until you catch them lying; an exposed hustler wants the car gone. Hard-up sellers take almost anything, and remember what you paid.

When the price is agreed and you have the cash and a free Bell Auto bay, the car is yours on the spot. It joins the collection as a **classified** purchase: titled, with its seller, price, history and true distance kept in its provenance.

## Consequences

- **Help someone who needs money.** Pay a hard-up seller a fair price and they give you something they no longer need (an unfitted part, now free to fit at Bell Auto) and thank you in the personal column.
- **Take advantage of them.** It works. The personal column will mention it.
- **Expose a dishonest seller.** Use what you found to buy cheaply, or report them to the Motor Trades Council for a small reward and a public warning. A reported hustler stays out of the paper for a while.
- **Steal the car.** The seller reports it. The car never takes a title.

## Valuation

`market value = book × age × distance × history × factory trim × condition + fitted parts`

- **Book** comes from the catalogue: category, top speed, acceleration and street rarity, calibrated so Bell Auto's dealer prices are about 1.2 × book.
- **Age** and **distance** use the car's year and its true odometer against an expected 16,000 km a year.
- **History**: one owner and a full service book add value; accident repairs, flood damage, fleet use and a corrected odometer take it away.
- **Factory trim** comes from the car's real street-trim roll. Named packages carry collector premiums.
- **Condition** reads the damage state: shell, engine, tires, suspension, panels and lamps.
- **Fitted parts** add a share of their workshop price.

Sellers price from that value through their personality. Buyers, collectors, the dealer (about 62%) and the breaker use the same value.

## Factory packages

| Package | Trim | Approximate rarity | Premium |
| --- | --- | --- | --- |
| Coachman | Ivory two-tone roof and chrome wheels | ~1 in 90 two-tone bodies | +40% |
| Nightline | Black wheels and smoked glass | ~1 in 20 | +18% |
| Grand Touring | Chrome wheels and blue glass | ~1 in 20 | +15% |
| Colour-keyed | Body-colour wheels on a metallic finish | ~1 in 20 | +12% |

The collector's register records every model and package you have seen in the paper and every one you have owned. Each edition, a collector's WANTED notice names a model and package and pays a premium for it.

## Editions and timing

- An edition is printed at 17:00 city time (every 48 real minutes).
- An ad runs one to three editions. Another buyer can take an open ad between editions; good deals go first.
- Your own ad runs two editions. Offers arrive over the evening; a matching collector's notice brings a premium offer.

## Persistence

The board, your circled ad, discovered notes, seller memory, your ads and offers, provenance, the personal column queue and the register are part of the checkpoint (`checkpoint.classifieds`, version 1, bounded and validated). A test drive is never saved: checkpoints wait until the car is back at the curb or the drive ends. Listed cars and sellers are rebuilt from the ad when you return.

## Implementation map

| Area | File |
| --- | --- |
| Street trim roll, shared by renderer and ads | `game/vehicle-trim.ts` |
| Sellers, ad copy, valuation, listing generation | `game/classifieds.ts` |
| Visits, inspection, test drive, negotiation, purchase, resale | `game/core/classifieds.ts` |
| Save reader | `game/core/classifieds-save.ts` |
| Interface | `game/ui-classifieds.ts`, `game/classifieds.css`, `game/render/classifieds-photo.ts` |
| Integration | `simulation.ts`, `save.ts`, `workshop.ts`, `core/workshop.ts`, `renderer.ts`, `ui.ts`, `main.ts`, `ui-pause.ts` |

## Verification

- `npm run typecheck`.
- Live in the local dev build (in the visible browser): open the page, circle an ad, drive to it, inspect every point, test-drive, catch a hustler, haggle, buy, store, advertise, take an offer, and confirm the save reloads with the board, notes and provenance intact.
