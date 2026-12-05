import { LOTTERY_LEGAL_NOTICE, LOTTERY_PRODUCTS, LOTTERY_RECEIPT_LIMIT, lotteryDrawSeconds, lotteryMoney, lotteryOdds, lotteryPrize, lotteryProduct, lotteryTicketCode, lotteryTicketReady, type LotteryProductId, type LotteryTicket } from './lottery';
import { lotteryOffer, lotteryUnlocked } from './core/lottery';
import { lotteryServiceReason } from './core/venues';
import { lotteryRetailer } from './lottery-retailers';
import { interfaceArt, sign } from './ui-art';
import type { GameState } from './core/types';

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const receiptAdvice = 'Every prize has published odds. Every ticket has one fixed result.';
const pendingSave = 'Saving your receipt is still pending. Keep this session open; the terminal will retry automatically.';
const holidayArt = `<img class="lottery-island-print" src="${interfaceArt('display/menus/saltwind.webp')}" alt="A Saltwind Cay postcard with the lighthouse and ferry" loading="lazy" decoding="async" width="560" height="316">`;

function postcard(id: string, title: string, collected: boolean): string {
  const face = collected
    ? `<img src="${interfaceArt('display/catalog/postcards/' + id + '.webp')}" alt="" width="160" height="112" loading="lazy" decoding="async">`
    : `<span class="postcard-back">${sign('lock')}</span>`;
  return `<article class="${collected ? 'collected' : ''}">${face}<strong>${title}</strong><small>${collected ? 'In your collection' : 'Find this view on the island'}</small></article>`;
}

export const lotteryDialog = `<section id="lottery-screen" class="modal lottery-panel" role="dialog" aria-modal="true" aria-labelledby="lottery-title" hidden>
  <header class="lottery-masthead counter-mast"><div class="lottery-seal" aria-hidden="true">${sign('ticket')}<span>STATE<br>LOTTERY</span></div><div class="lottery-brand"><p>VESPER STATE LOTTERY COMMISSION</p><h2 id="lottery-title">State lottery</h2><span>Fortune &amp; island holidays · Licensed retail terminal</span></div><div class="lottery-cash"><small>YOUR CASH</small><strong id="lottery-cash">$0</strong></div><button class="lottery-close" data-action="lottery-close" aria-label="Close lottery terminal">${sign('close')}<span>CLOSE</span></button></header>
  <div class="lottery-body">
  <div class="lottery-location"><span id="lottery-retailer">PERSONAL TICKET WALLET</span><span id="lottery-round">COMMISSION ROUND 001</span></div>
  <div id="lottery-lock" class="lottery-lock" role="note" hidden>${sign('lock')}<div><strong>BY ORDER OF THE APPEALS COURT</strong><p>${escape(LOTTERY_LEGAL_NOTICE)}</p></div><span>SALES<br>SUSPENDED</span></div>
  <nav class="lottery-tabs" aria-label="Lottery products and receipts">${LOTTERY_PRODUCTS.map(product => `<button data-action="lottery-product" data-value="${product.id}" aria-pressed="${product.id === 'fortune'}"><span>${sign(product.id === 'fortune' ? 'ticket' : 'lighthouse')}</span>${escape(product.name)}<b>${lotteryMoney(product.price)}</b></button>`).join('')}<button data-action="lottery-wallet" aria-pressed="false"><span>${sign('journal')}</span>My receipts <b id="lottery-count">0</b></button></nav>
  <div class="lottery-layout"><section class="lottery-catalog" data-scroll-panel tabindex="0" aria-label="Product details and exact prize odds"><div id="lottery-product-detail"></div><div id="lottery-travel-wallet" hidden></div></section>
  <aside class="lottery-receipts" aria-label="Ticket wallet"><div class="lottery-wallet-heading"><span>YOUR TICKET WALLET</span><small id="lottery-capacity"></small></div><div id="lottery-ticket-list" class="lottery-ticket-list" aria-label="Unsettled tickets"></div><div id="lottery-ticket-detail" class="lottery-ticket-detail" data-scroll-panel tabindex="0"></div><div class="lottery-counter-note" id="lottery-counter-note"></div></aside></div>
  </div>
  <footer class="lottery-footer"><div id="lottery-feedback" role="status" aria-live="polite">${receiptAdvice}</div><span>Next draw <b data-lottery-countdown>5:00</b> · Clock advances while playing</span></footer>
</section>`;

export const vacationHud = `<aside id="vacation-hud" class="vacation-hud" aria-label="Saltwind Cay visitor pass" hidden><span>${sign('lighthouse')} SALTWIND CAY / VISITOR PASS</span><strong>Stay a little longer.</strong><p id="vacation-postcard-count">0 / 3 postcards</p><small>Return launch at the arrival jetty.<br>Your fare home is already covered.</small><button data-action="lottery" aria-label="Open holiday passes and postcard collection">View keepsakes ${sign('right')}</button></aside>`;

/** Receipts only present committed simulation state. Rendering never chooses an outcome. */
export class LotteryUI {
  retailerId = '';
  productId: LotteryProductId = 'fortune';
  private wallet = false;
  private ticketId?: number;
  private productKey = '';
  private receiptsKey = '';
  private travelKey = '';
  private persistenceBlocked = false;
  constructor(private refs: Record<string, HTMLElement>) {}

  open(state: GameState, retailerId = ''): void {
    this.retailerId = retailerId; this.wallet = !retailerId;
    this.ticketId = state.lottery.tickets.at(-1)?.id ?? state.lottery.history.at(-1)?.id;
    this.receipt(this.persistenceBlocked ? pendingSave : receiptAdvice, !this.persistenceBlocked);
    this.invalidate(); this.render(state);
    this.resetCatalogScroll(); this.refs['lottery-ticket-detail'].scrollTop = 0;
  }
  select(value: string, state: GameState): void {
    const product = lotteryProduct(value); if (!product) return;
    this.productId = product.id; this.wallet = false; this.invalidate(); this.render(state);
    this.resetCatalogScroll();
  }
  showWallet(state: GameState): void { this.wallet = true; this.invalidate(); this.render(state); this.resetCatalogScroll(); }
  selectTicket(id: number, state: GameState): void { this.ticketId = id; this.receiptsKey = ''; this.render(state); }
  setPersistenceBlocked(blocked: boolean): void {
    if (this.persistenceBlocked === blocked) return;
    this.persistenceBlocked = blocked; this.invalidate();
    this.receipt(blocked ? pendingSave : 'Save complete. Your ticket wallet is up to date.', !blocked);
  }
  receipt(message: string, ok: boolean, ticketId?: number): void {
    if (ticketId !== undefined) { this.ticketId = ticketId; this.receiptsKey = ''; }
    this.refs['lottery-feedback'].textContent = message;
    this.refs['lottery-feedback'].classList.toggle('lottery-error', !ok);
  }
  private invalidate(): void { this.productKey = this.receiptsKey = this.travelKey = ''; }
  private resetCatalogScroll(): void {
    this.refs['lottery-screen'].querySelectorAll<HTMLElement>('.lottery-body,.lottery-layout,.lottery-catalog')
      .forEach(panel => panel.scrollTop = 0);
  }
  private replace(id: string, markup: string): void {
    const root = this.refs[id], focused = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null;
    const action = focused?.dataset.action, value = focused?.dataset.value;
    root.innerHTML = markup;
    if (focused) {
      const same = Array.from(root.querySelectorAll<HTMLElement>('[data-action]')).find(button => button.dataset.action === action && button.dataset.value === value);
      (same ?? root.querySelector<HTMLElement>('[data-receipt-primary]'))?.focus({ preventScroll: true });
    }
  }

  render(state: GameState): void {
    const lottery = state.lottery, retailer = lotteryRetailer(this.retailerId), product = lotteryProduct(this.productId)!;
    const unlocked = lotteryUnlocked(state), offer = lotteryOffer(state, product.id);
    const onIsland = !!lottery.vacation.trip;
    const physical = onIsland ? 'Licensed counters are on the mainland. Return from the arrival jetty whenever you are ready; the crossing is free.'
      : lotteryServiceReason(state, this.retailerId);
    const blocked = this.persistenceBlocked ? pendingSave : physical;
    this.refs['lottery-cash'].textContent = lotteryMoney(Math.floor(state.player.cash));
    this.refs['lottery-retailer'].textContent = retailer ? `${retailer.name.toUpperCase()} · ${retailer.address}` : 'PERSONAL WALLET · VISIT A LICENSED COUNTER TO TRADE';
    this.refs['lottery-round'].textContent = `COMMISSION ROUND ${String(lottery.round + 1).padStart(3, '0')}`;
    this.refs['lottery-lock'].hidden = unlocked;
    this.refs['lottery-count'].textContent = String(lottery.tickets.length);
    this.refs['lottery-capacity'].textContent = `${lottery.tickets.length} / ${LOTTERY_RECEIPT_LIMIT} receipts`;
    this.refs['lottery-screen'].classList.toggle('lottery-wallet-open', this.wallet);
    this.refs['lottery-screen'].querySelectorAll<HTMLElement>('[data-action="lottery-product"]').forEach(button => button.setAttribute('aria-pressed', String(!this.wallet && button.dataset.value === product.id)));
    this.refs['lottery-screen'].querySelector('[data-action="lottery-wallet"]')?.setAttribute('aria-pressed', String(this.wallet));
    this.refs['lottery-product-detail'].hidden = this.wallet;
    this.refs['lottery-travel-wallet'].hidden = !this.wallet;
    this.refs['lottery-counter-note'].textContent = blocked ?? 'Collect at any licensed counter. Car handover is outside this shop.';
    const key = `${product.id}/${unlocked}/${offer.remaining}/${offer.reason}/${state.player.cash}/${blocked}`;
    if (key !== this.productKey) {
      this.productKey = key;
      const reason = blocked ?? (!offer.allowed ? offer.reason : '');
      this.replace('lottery-product-detail', `<div class="lottery-product-hero ${product.id === 'escapes' ? 'lottery-holiday' : ''}"><span class="lottery-edition">${product.id === 'fortune' ? 'THE ORIGINAL / INSTANT REVEAL' : 'THE ISLAND EDITION / FIVE-MINUTE DRAW'}</span><h3>${product.id === 'fortune' ? 'State of<br><em>Fortune.</em>' : 'Saltwind<br><em>Escapes.</em>'}</h3><p>${escape(product.subtitle)}</p>${product.id === 'escapes' ? holidayArt : '<div class="lottery-jackpot"><span>TOP CASH PRIZE</span><strong>$15,000</strong><small>1 in 2,000 · 0.05% per ticket</small></div>'}<div class="lottery-product-meta"><span>${offer.remaining} of ${product.allowance} entries left this round</span><span>${product.draw === 'instant' ? 'Reveal after purchase' : 'Results at the next draw'}</span></div></div>
        <div class="lottery-purchase"><button data-action="lottery-buy" data-value="${product.id}" ${reason ? 'disabled' : ''} aria-describedby="lottery-buy-reason"><span>${product.id === 'fortune' ? 'Buy one Fortune ticket' : 'Enter the next island draw'}</span><b>${lotteryMoney(product.price)}</b>${sign('right')}</button><p id="lottery-buy-reason">${escape(reason || 'One ticket, one result. Your purchase and allowance are saved together.')}</p>${physical && !onIsland ? '<button class="lottery-text-button" data-action="lottery-locations">Find a licensed retailer ' + sign('right') + '</button>' : ''}</div>
        <section class="lottery-odds"><div><h4>Prize odds</h4><span>FIXED ODDS / PER TICKET</span></div><table><thead><tr><th scope="col">Prize</th><th scope="col">Chance</th></tr></thead><tbody>${product.prizes.map(({ prizeId, weight }) => { const prize = lotteryPrize(prizeId)!; return `<tr class="${prize.kind === 'none' ? 'lottery-no-prize' : ''}"><td>${escape(prize.name)}</td><td>${lotteryOdds(weight)}</td></tr>`; }).join('')}</tbody></table><p>${product.id === 'fortune' ? 'Cars are delivered as drivable vehicles. Repeat Comet wins pay $750; repeat Vandal wins pay $1,800. Supplies are usable field equipment.' : 'A holiday includes one ferry departure, an unlimited stay, and a free trip home. Extra wins grant extra visits; passes never expire.'}</p><small>Allowances are shared across shops and both leads. Playing advances the round; menus pause it.</small></section>`);
    }
    this.renderWallet(state, blocked);
    this.refs['lottery-screen'].querySelectorAll<HTMLElement>('[data-lottery-countdown]').forEach(el => el.textContent = clock(lotteryDrawSeconds(lottery)));
  }

  private renderWallet(state: GameState, blocked: string | null): void {
    const lottery = state.lottery, travelKey = JSON.stringify([lottery.vacation, lottery.history]);
    if (this.wallet && travelKey !== this.travelKey) {
      this.travelKey = travelKey;
      this.replace('lottery-travel-wallet', `<div class="lottery-travel-heading"><span>YOUR HOLIDAY FOLDER</span><h3>Holiday <em>passes</em></h3>${holidayArt}<div class="lottery-pass-balance"><strong>${lottery.vacation.vouchers}</strong><span>UNUSED HOLIDAY PASSES<small>${lottery.vacation.visits} visits to Saltwind Cay</small></span></div><p>${lottery.vacation.trip ? 'You are on Saltwind Cay. Walk to the arrival jetty whenever you are ready to return. Your return is always free.' : lottery.vacation.vouchers ? 'Your launch leaves from the South Ferry ticket window. Travel on foot, between jobs, with a clear wanted status. Your car stays in Vesper Bay.' : 'Win a Saltwind Escapes holiday and your pass will be kept here. All visits include a free return.'}</p>${lottery.vacation.vouchers && !lottery.vacation.trip ? '<button class="lottery-route" data-action="lottery-ferry">Route to South Ferry ' + sign('right') + '</button>' : ''}<h4>POSTCARDS FROM SALTWIND</h4><div class="lottery-postcards">${[['lighthouse', 'The old lighthouse'], ['tide-pools', 'The glass shallows'], ['sunset', 'The last light']].map(([id, title]) => postcard(id, title, lottery.vacation.postcards.includes(id))).join('')}</div></div><section class="lottery-history"><h4>RECENT SETTLEMENTS</h4>${lottery.history.length ? lottery.history.slice().reverse().map(ticket => `<div><span>${lotteryTicketCode(ticket.id)}<small>${escape(lotteryPrize(ticket.prizeId)?.name ?? '')}</small></span><b>${ticket.cash ? lotteryMoney(ticket.cash) : ticket.settlement === 'none' ? 'NO PRIZE' : 'COLLECTED'}</b></div>`).join('') : '<p>Settled receipts will be filed here.</p>'}</section>`);
    }
    const receiptsKey = JSON.stringify([lottery.tickets, lottery.history.at(-1), this.ticketId, lottery.round, blocked]);
    if (receiptsKey !== this.receiptsKey) {
      this.receiptsKey = receiptsKey;
      const tickets = lottery.tickets.slice().reverse();
      const selected = tickets.find(ticket => ticket.id === this.ticketId) ?? lottery.history.find(ticket => ticket.id === this.ticketId) ?? tickets[0] ?? lottery.history.at(-1);
      if (selected) this.ticketId = selected.id;
      this.replace('lottery-ticket-list', tickets.map(ticket => `<button data-action="lottery-ticket" data-value="${ticket.id}" aria-pressed="${ticket.id === selected?.id}"><span>${lotteryTicketCode(ticket.id)}<small>${escape(lotteryProduct(ticket.product)!.name)}</small></span><b>${ticket.revealed ? 'WINNER' : lotteryTicketReady(lottery, ticket) ? 'READY' : 'IN DRAW'}</b></button>`).join(''));
      this.replace('lottery-ticket-detail', selected ? this.ticketMarkup(state, selected, blocked) : `<div class="lottery-empty">${sign('journal')}<h3>No tickets yet.</h3><p>Choose a product to buy your first ticket. Your receipt stays here until you reveal the result and collect any prize.</p><span>NOTHING EXPIRES HERE</span></div>`);
    }
  }

  private ticketMarkup(state: GameState, ticket: LotteryTicket, blocked: string | null): string {
    const product = lotteryProduct(ticket.product)!, prize = lotteryPrize(ticket.prizeId)!, ready = lotteryTicketReady(state.lottery, ticket);
    const settled = !state.lottery.tickets.some(item => item.id === ticket.id), retailer = lotteryRetailer(ticket.retailerId);
    return `<article class="lottery-paper ${ticket.revealed && prize.kind !== 'none' ? 'lottery-paper-winner' : ''}"><div class="lottery-paper-top"><span>OFFICIAL PLAYER RECEIPT</span>${sign('star')}</div><h3>${escape(product.name)}</h3><div class="lottery-ticket-number">${lotteryTicketCode(ticket.id)}</div><dl><div><dt>ISSUED BY</dt><dd>${escape(retailer?.name ?? 'Licensed retailer')}</dd></div><div><dt>ENTRY PAID</dt><dd>${lotteryMoney(product.price)}</dd></div><div><dt>DRAW</dt><dd>${product.draw === 'instant' ? 'INSTANT' : String(ticket.round + 1).padStart(3, '0')}</dd></div></dl><div class="lottery-reveal ${ticket.revealed ? 'lottery-revealed' : ''}">${ticket.revealed ? `<span>${prize.kind === 'none' ? 'RESULT' : 'WINNING RECEIPT'}</span><strong>${escape(prize.name)}</strong><p>${escape(prize.description)}</p>` : `<span>${ready ? 'YOUR RESULT IS SEALED' : 'ENTRY CONFIRMED'}</span><strong>${ready ? 'Ready when you are.' : 'See you at the draw.'}</strong><p>${ready ? 'Reveal at a licensed counter. Your result is already fixed.' : 'Next draw in <b data-lottery-countdown></b> of active play. Leave the shop and keep playing.'}</p>`}</div><div class="lottery-barcode" aria-hidden="true"></div><small class="lottery-ticket-fine">${settled ? 'SETTLED / CANNOT BE PAID AGAIN' : 'KEEP THIS RECEIPT / NO EXPIRY'}</small></article>
      ${!settled && ready ? `<button class="lottery-receipt-action" data-receipt-primary data-action="${ticket.revealed ? 'lottery-claim' : 'lottery-reveal'}" data-value="${ticket.id}" ${blocked ? 'disabled' : ''}>${ticket.revealed ? 'Collect this prize' : 'Reveal this ticket'} ${sign('right')}</button>` : ''}
      ${settled && prize.kind === 'vacation' ? '<button class="lottery-route" data-action="lottery-wallet">View your holiday pass ' + sign('right') + '</button>' : ''}`;
  }
}
