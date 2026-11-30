/** Story-facing menus. Jobs begin at their contacts in the city. */
export const campaignDialog = `
<section id="campaign-screen" class="modal campaign-panel" role="dialog" aria-modal="true" aria-labelledby="campaign-title" hidden>
  <div class="modal-top"><span class="modal-eyebrow">MARA VENN / STORY & CONTACTS</span><button class="close-button" data-action="close" aria-label="Close story and contacts">×</button></div>
  <h2 id="campaign-title">Everybody owes somebody.</h2>
  <p class="modal-intro">The book is only the beginning. Take work, keep your car moving, and decide who gets a place beside you.</p>
  <ol class="story-tickets" aria-label="Story jobs">
    <li id="ticket-p00" class="story-ticket"><span class="ticket-number">P00</span><div><div class="ticket-heading"><h3>The Wrong Car</h3><span id="ticket-p00-status" class="ticket-status">IN PROGRESS</span></div><p>Denny’s last repo brings home a Crown sedan, a red ledger, and a problem nobody wants to explain.</p><small>DENNY ROOK · ROOK & VENN</small></div></li>
    <li id="ticket-m01" class="story-ticket"><span class="ticket-number">M01</span><div><div class="ticket-heading"><h3>Outstanding Balance</h3><span id="ticket-m01-status" class="ticket-status">AFTER P00</span></div><p>Tess has a customer stranded at the docks. Bring their damaged car back carefully. Someone at the yard has questions about the sedan.</p><small>TESS BELL · BELL AUTO</small></div></li>
    <li id="ticket-m02" class="story-ticket"><span class="ticket-number">M02</span><div><div class="ticket-heading"><h3>Harbor Rate</h3><span id="ticket-m02-status" class="ticket-status">AFTER M01</span></div><p>A paid freight run for the Breakwater crew. Take the streets or the waterfront, and find out what the cargo is worth to you.</p><small>INEZ’S RUNNER · FREIGHT YARD</small></div></li>
    <li id="ticket-m03" class="story-ticket"><span class="ticket-number">M03</span><div><div class="ticket-heading"><h3>Everybody Eats</h3><span id="ticket-m03-status" class="ticket-status">AFTER M02</span></div><p>Crown’s guards are holding Kian at the east quay worksite. Use the cover and service gate, or confront the guards. Get him out and bring him back to Mercer.</p><small>INEZ CALDER · MERCER DINER</small></div></li>
  </ol>
  <div class="campaign-services" aria-label="Contacts and services"><div><span>BELL AUTO</span><strong id="campaign-workshop">MEET TESS</strong></div><div><span>FREIGHT WORK</span><strong id="campaign-freight">LOCKED</strong></div><div><span>BREAKWATER TRUST</span><strong id="campaign-trust">NO CONTACT</strong></div><div><span>ROOK & VENN PROTECTION</span><strong id="campaign-protection">MEET INEZ AFTER HARBOR RATE</strong></div></div>
  <div class="campaign-next"><span class="modal-eyebrow">NEXT ON YOUR PAGER</span><h3 id="campaign-next-title">One last delivery</h3><p id="campaign-next-detail"></p></div>
  <p id="campaign-evidence" class="fine-print" hidden>The Red Book and callback cassette remain in Mara’s custody.</p>
  <button class="primary-button compact" data-action="close">BACK TO THE NIGHT <span>↗</span></button>
</section>`;

export const harborChoiceDialog = `
<section id="choice-screen" class="modal harbor-choice" role="dialog" aria-modal="true" aria-labelledby="choice-title" hidden>
  <span class="modal-eyebrow">M02 / HARBOR RATE</span>
  <h2 id="choice-title">A seat or a shipment.</h2>
  <p class="modal-intro">Lou’s stranded at the waterfront. The bonus load fills the passenger space. You can keep the cargo fee or leave it behind and bring your partner home.</p>
  <div class="harbor-options">
    <button class="harbor-option" data-action="harbor-choice" data-value="partner"><span class="ticket-status">TAKE THE DETOUR</span><strong>Go back for Lou.</strong><span>Leave the bonus cargo. Drive to Lou and bring them to Mercer’s receiving point.</span><small>$300 base pay · +3 Breakwater trust</small></button>
    <button class="harbor-option" data-action="harbor-choice" data-value="cargo"><span class="ticket-status">FINISH THE CONTRACT</span><strong>Keep the shipment.</strong><span>Carry on to the freight drop. Another driver will be called for Lou.</span><small>$300 base pay + $120 cargo bonus · +1 trust</small></button>
  </div>
  <p class="fine-print">The decision is saved when selected. You still have to finish the drive. Both routes continue the story.</p>
</section>`;
