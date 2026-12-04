import { sign } from './ui-art';
import { indexedMenu, menuHeading } from './ui-menu-print';

const crownYardGuide = `<h3>CROWN YARD</h3><p id="yard-guide">Mara starts in the freight truck. The amber arrows swing around the rust stack to the west gate. The blue chevrons take a shorter turn through the pallet lane.</p>
      <dl><dt><kbd data-binding="interact">E</kbd> / Y</dt><dd>Switch seats. Release the pedals as the other lead takes control.</dd>
      <dt><kbd data-binding="command">Q</kbd> / B</dt><dd>As Mara, call Kian to work the prepared lift approach while you drive.</dd>
      <dt><kbd data-binding="command">Q</kbd> + <kbd data-binding="accelerate">W</kbd> / <kbd data-binding="reverse">S</kbd></dt><dd>As Kian, stop with both tines in the pockets. Hold the first key and use the pedals to raise or lower. On a controller, hold B with RT or LT. Touch players can hold Raise or Lower.</dd>
      <dt><kbd data-binding="horn">H</kbd> / L3</dt><dd>Reverse the pallet into receiving, lower it, then sound the horn to call the dockers to their van.</dd></dl>
      <p>Loaded forks need more turning room and braking distance. A hard impact can shake the freight loose. Pick it up again from either open end. The truck finishes when the rear clears the west gate. You can restart the rehearsal from Pause.</p>`;

const streetCrimeGuide = `<h3>STREET CRIME</h3><p>Crews work the same blocks you do. A collector leaning on a business, a hand in someone’s pocket, a stolen car or two rivals crossing paths can become your problem—or carry on without you.</p>
      <h3>READ THE SITUATION</h3><p>The local incident card explains what Mara has noticed. Alerts on the map mark witnessed trouble; cases mark recoverable property. An ordinary passerby does not become a marked enemy before their intentions are revealed.</p>
      <p>Use <kbd data-binding="interact">E</kbd> / Y / touch USE for the action shown: report from a safe distance, intervene nearby, comply with a demand, or recover property. Check the words and amount before you act. Walking away, finding cover and fighting use the normal movement and combat controls.</p>
      <h3>WHEN YOU ARE THE TARGET</h3><p>Threats give you a warning. Keep moving to escape, resist, or pay the displayed demand. Money marked “at risk” is still yours while there is a chance to recover it. The street record confirms an actual loss or secured property once the encounter ends.</p>
      <p>Follow a fleeing thief only if you want to take the risk. If property is dropped, get close and use the recovery prompt. Reporting an incident calls a response to that location; it does not give the police permission to ignore crimes you commit.</p>
      <h3>CASH COUNTER HOLD-UPS</h3><p>Walk to a staffed till in a participating public venue, Brass &amp; Iron branch or clothing shop. The cash-counter card shows the take. Hold <kbd data-binding="command">Q</kbd> / controller X / the HOLD UP button to demand it. A brief tap does not start a robbery. Keep holding until the collection bar fills; moving or letting go stops the attempt.</p><p>Staff call police once the demand is committed, even if you leave without the money. Leave the room and break the pursuit to secure your take. Arrest or recovery forfeits unsecured cash. A reported till stays unavailable for six minutes of simulation time, and its cooldown and police report survive saving and reloading.</p><h3>THE BLOCK REMEMBERS</h3><p>Intervention changes neighborhood goodwill and a crew’s attention. The atlas keeps your recent outcomes, losses and secured property, together with the factions’ reactions. Crew hostility is separate from police pursuit. Secured property goes back to its owner. A crew’s grudge can outlast the encounter.</p>
      <p>Story jobs and home take priority over random trouble. After a direct attack the city gives you breathing room before another crew can make you its target.</p>`;

export const guideDialog = indexedMenu('guide', 'Field guide',
  menuHeading('wheel', 'guide-title', 'Field guide', 'Rook &amp; Venn / Driver handbook', 'Close field guide'), [
    { label: 'Behind the wheel', icon: 'car', content: `<dl>
      <dt><kbd data-binding="accelerate">W</kbd> <kbd data-binding="reverse">S</kbd></dt><dd>Accelerate / brake, then reverse</dd>
      <dt><kbd data-binding="left">A</kbd> <kbd data-binding="right">D</kbd></dt><dd>Steer left / right</dd>
      <dt><kbd data-binding="handbrake">SPACE</kbd></dt><dd>Handbrake. Release to regain grip.</dd>
      <dt><kbd data-binding="interact">E</kbd></dt><dd>Enter / exit. Stop before getting out.</dd>
      <dt><kbd data-binding="horn">H</kbd></dt><dd>Hold the horn</dd></dl>${crownYardGuide}` },
    { label: 'Helicopters', icon: 'heading', content: `<h3>TAKE THE CITY FROM ABOVE</h3><p>Two H markers identify permanent helicopter pickup sites: the east medical transfer apron at Vesper General Hospital in Municipal Core, and Breakwater Air Services beside Brine Ship Repair on the waterfront. Both have street entrances. The Street atlas includes directions and live aircraft availability at each site. A pale green aircraft marker shows a helicopter you have taken and parked elsewhere.</p>
      <p>Walk up to the cabin and press <kbd data-binding="interact">E</kbd> / Y / touch USE. Allow the rotor to spool up, then lift clear of the buildings before flying forward.</p><dl>
      <dt><kbd data-binding="accelerate">W</kbd> / <kbd data-binding="reverse">S</kbd></dt><dd>Fly forward / backward. Controller: RT / LT.</dd>
      <dt><kbd data-binding="left">A</kbd> / <kbd data-binding="right">D</kbd></dt><dd>Turn left / right. Controller: left stick.</dd>
      <dt><kbd data-binding="handbrake">SPACE</kbd></dt><dd>Climb. Controller: hold A. Touch: RISE.</dd>
      <dt><kbd data-binding="sneak">C</kbd></dt><dd>Descend. Controller: hold B. Touch: DESCEND.</dd>
      <dt><kbd data-binding="sprint">SHIFT</kbd></dt><dd>Brake into a hover. Controller: hold L3. Touch: HOVER.</dd>
      <dt><kbd data-binding="interact">E</kbd></dt><dd>Exit after landing and stopping at street level. Controller: Y. Touch: USE.</dd></dl>
      <h3>WATCH YOUR APPROACH</h3><p>Releasing climb and descend holds your altitude. The flight instruments show heading, altitude above city ground level, vertical speed and rotor readiness. RADAR ALT measures the gap to the surface directly beneath you; check the skyline ahead before flying forward.</p><p>Reduce forward speed and descend gently into a clear space. The flight status warns of low clearance and fast descents. Buildings and hard landings can damage the aircraft; land before the airframe fails. Roofs can support a landing, but you must return to street level before getting out.</p>
      <h3>POLICE AIR SUPPORT</h3><p>At three levels of heat, police can bring a helicopter into the pursuit. Its searchlight follows you and its gunner fires bursts after acquiring a clear sightline. Tall buildings can interrupt visual contact. Keep moving and break their view until the search clears.</p>` },
    { label: 'After hours', icon: 'car', content: `<h3>FIND THE LINE</h3><p>Between 21:00 and 05:30, rare racing crews gather in Breakwater, Switchyard and Blackglass. Look for the cars, work lamps and painted starting line. A meet appears on the atlas only after you discover it nearby. The crew moves on if you leave them waiting.</p>
      <h3>PUT YOUR MONEY DOWN</h3><p>Bring a working road car, lose any police tail, and stop beside the grid. Press <kbd data-binding="interact">E</kbd> / Y / touch USE to hear the terms. Use again to pay the displayed entry. The money goes into the pot before the lights; leaving or reloading does not return it.</p>
      <h3>DRIVE THE WHOLE COURSE</h3><p>Take every marked gate in order. The timing slip shows position, the next turn, lap and penalties. A missed gate must be recovered. Clean finishes earn respect and an extra payment. Other drivers race with real cars: contact, damage and traffic still matter.</p>
      <h3>THEY DRIVE HOME TOO</h3><p>A scrape gets a warning. Repeated deliberate rams bring time penalties and aggressive blocking or counter-bumps from the driver you hit. Gunfire or serious violence forfeits the race, scatters the meet and brings police attention. Crews remember trouble between visits, and may refuse another entry.</p>
      <p>Use Retire from race in Pause to withdraw. The result slip shows your stake, cash returned and net result. Discovered routes, records and crew standing remain in Missions &amp; Objectives.</p>` },
    { label: 'On foot', icon: 'walk', content: `<dl>
      <dt><span class="movement-keys"><kbd data-binding="accelerate">W</kbd><kbd data-binding="left">A</kbd><kbd data-binding="reverse">S</kbd><kbd data-binding="right">D</kbd></span></dt><dd>Move around the city</dd>
      <dt><kbd data-binding="sprint">SHIFT</kbd></dt><dd>Sprint</dd>
      <dt><kbd data-binding="interact">E</kbd></dt><dd>Take the nearest car / interact</dd>
      <dt>MOUSE / RS</dt><dd>Aim independently of movement</dd>
      <dt>STEADY AIM</dt><dd>Hold RMB, keep the right stick aimed, or hold a touch aim point to steady the weapon. Moving and sustained fire open the crosshair; let it settle between bursts for tighter shots.</dd>
      <dt>HEAT SEEKERS</dt><dd>The Harbor Launcher and Marlowe R4 can track running or hot vehicles. Hold your aim on one until the brackets close and the lock tone sounds, then fire. An early shot flies straight. Buildings interrupt tracking; cold parked cars and wrecks do not attract the seeker.</dd>
      <dt><kbd data-binding="attack">F</kbd> / CLICK</dt><dd>Fire or strike in the aimed direction. Tap for the sidearm or scattergun; hold for the automatic. Solid cover and vehicles block shots.</dd>
      <dt><kbd>1</kbd>–<kbd>4</kbd> / <kbd data-binding="weaponCycle">V</kbd></dt><dd>Choose unarmed, sidearm, automatic or scattergun. V cycles the loadout. Rebound number keys keep their assigned action.</dd>
      <dt><kbd>B</kbd></dt><dd>Open the arsenal to browse your weapons and field gear. Buy additional equipment at Brass &amp; Iron.</dd>
      <dt><kbd data-binding="locker">L</kbd> / SHIFT+1–8</dt><dd>Street weapon locker: inspect supply leads or draw a street weapon you have found. 0 holsters everything. Mercer P9 and Quay M12 can also fire from a car with click or R3.</dd>
      <dt><kbd data-binding="reload">X</kbd></dt><dd>Reload from your reserve. Restock on foot at the yard repair bay for $35 when the heat is clear.</dd>
      <dt><kbd data-binding="handbrake">SPACE</kbd></dt><dd>Dodge in your movement direction. Wait for the ready indicator between dodges.</dd>
      <dt><kbd data-binding="sneak">C</kbd></dt><dd>Hold to sneak. Cover blocks guard sight.</dd>
      <dt><kbd data-binding="command">Q</kbd></dt><dd>Ask Kian to wait or follow within earshot. At a staffed cash counter, hold to demand the till instead.</dd></dl>` },
    { label: 'Wildlife', icon: 'harbor', content: `<h3>SHARE THE STREETS</h3><p>Look for gulls along Breakwater, rats around yards and service lanes, and cats outside Mercer’s Diner and Blue Hour Arcade. Rook &amp; Venn’s yard has a dog of its own. Walk quietly and give animals room to feed, rest and wander.</p>
      <p>Once Bellwether County opens, watch the pools and wetlands for ducks, geese and herons. Deer and rabbits keep to orchard and field edges; livestock gather at Three Elms and East Head Fold.</p>
      <h3>READ THE WARNING</h3><p>Geese defend their patch and guard dogs defend their yards. Watch for an animal turning to face you, a threatening stance and the wildlife warning on screen. Back away before it closes the distance. Horns and gunfire can scatter animals, but a close threat may hold its ground.</p>
      <p>Dodge with <kbd data-binding="handbrake">SPACE</kbd> / controller B as an animal commits to a lunge. Move across its path, then use the pause between attacks to get clear. Put a solid wall or parked vehicle between you and the animal, or get inside a car.</p>
      <h3>AFTER DARK</h3><p>Pinebreak’s wolves become dangerous at night. A pack can circle before one wolf moves in; keep an escape route and retreat while you still have room. An unusually aggressive raccoon also lives around Lantern Court. Give it distance if it approaches instead of fleeing.</p>
      <h3>TREAT THE INJURY</h3><p>Bites and heavy hits can leave you bleeding or limping. Reach safety and use a medkit, receive first aid, or rest at home. Treatment clears these injuries; getting into a car alone does not treat a wound.</p>
      <h3>CONSEQUENCES STAY</h3><p>Weapons, fire, explosions and moving vehicles can injure or kill animals. Slow down near flocks and livestock. Animal wounds and deaths remain when you save and continue. Shooting or striking an owned animal in view of witnesses can bring police attention.</p>` },
    { label: 'City work', icon: 'map', content: `<p>Use the atlas to navigate to 12 repeatable courier, taxi, circuit and salvage tickets. You accept jobs at their pickup, using your own vehicle. Watch the clock and condition; a wreck or a missed deadline ends the ticket.</p>
      <p>Case icons mark street weapons. Cartridges mark ammunition. Walk over loose supplies on foot and use the interact button at secured lockers.</p>
      <h4>Brass &amp; Iron weapon stores</h4>
      <p>Red handgun icons mark nine staffed stores: one in every city district and three across Bellwether County. Open the Street atlas or choose Weapon stores from Pause to route to a branch. County branches open with your county pass.</p>
      <p>Leave your vehicle and press the interact button at the doorway or counter. Browse, rotate the equipment, buy weapons, replenish ammunition, fit armor or receive first aid. All branches share your inventory. New purchases include ammunition and are equipped immediately; the receipt saves both your cash and equipment. Street specials keep their story requirements. Lose any police pursuit before shopping.</p>
      <p>Wrenches mark repairs. Crosses mark first aid. Outlined diamonds mark records you can collect on foot. Discover all six districts and spend your earnings keeping your ride on the road.</p>
      <h3>READ THE NIGHT</h3>
      <p><span class="inline-diamond">${sign('right', 'destination-chevron')}</span> Follow the chevron to your destination. Stop in the delivery bay and press <kbd data-binding="interact">E</kbd> to finish a job.</p>
      <p><span class="inline-diamond secondary">${sign('beacon')}</span> Break line of sight to shake a tail. Buildings hide you. Keep away until the search clears.</p>
      <p>Repairs at the yard are free during P00, then cost up to $60. Bring Kian home in Everybody Eats to reduce the yard price to $25. Keep Mercer’s deliveries running in A Bad Investment for the $15 rate. Finish Outstanding Balance to open Tess’s workshop at Bell Auto. If the Crown sedan is wrecked, recover its satchel. Use Restore Checkpoint in the pause menu to retry; arrest restores it automatically.</p>
      <p>At Crown’s yard, suspicion rises when a guard sees you. Break the sightline to lose their attention. A bright guard windup gives you time to dodge. Kian walks around the same obstacles you do; stop a car near him and wait for him to board before driving away.</p><dl>
      <dt><kbd>M</kbd> / <kbd>TAB</kbd></dt><dd>City atlas, contracts & mission journal</dd>
      <dt><kbd>ESC</kbd></dt><dd>Pause / settings</dd>
      <dt><kbd>R</kbd></dt><dd>Radio on / off</dd>
      <dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Previous / next station while driving</dd>
      <dt><kbd>+</kbd> <kbd>−</kbd></dt><dd>Camera zoom</dd></dl>${streetCrimeGuide}` },
    { label: 'Controller', icon: 'controller', content: `<h4>Driving</h4>LS steer · RT accelerate · LT brake / reverse · A handbrake · Y interact · X radio · L3 horn<h4>Helicopters</h4>LS turn · RT forward · LT backward · A climb · B descend · L3 hover · Y enter / exit after landing<h4>On foot</h4>LS move · RS aim · RT fire / strike · LT sneak · B dodge · A sprint · X follow / wait or hold up a cash counter · Y interact<br>D-pad right next weapon · D-pad left unarmed · D-pad down reload · D-pad up arsenal · R3 street locker<br>Menu pause · View map · LB / RB zoom<br>
      <h4>Menus</h4> D-pad / left stick move · A select · B back · Left / right adjust settings` },
  ]);

export const settingsDialog = indexedMenu('settings', 'Settings',
  menuHeading('console', 'settings-title', 'Settings', 'Vesper Bay / Control desk', 'Close settings'), [
    { label: 'Audio', icon: 'sound', content: `<label class="range-setting">MASTER VOLUME <output id="master-output">60%</output><input id="master" type="range" min="0" max="1" step="0.05"></label>
      <label class="range-setting">MUSIC VOLUME <output id="music-output">48%</output><input id="music" type="range" min="0" max="1" step="0.01"></label>` },
    { label: 'Picture & access', icon: 'settings', content: `<label class="select-setting">GRAPHICS<select id="quality"><option value="high">HIGH · ambient occlusion & soft shadows</option><option value="low">PERFORMANCE · lighter effects</option></select></label>
      <label class="select-setting">BLOOD EFFECTS<select id="bloodIntensity"><option value="full">FULL · spray, splatter & pools</option><option value="reduced">REDUCED · smaller splashes</option><option value="off">OFF</option></select></label>
      <label class="range-setting">SUBTITLE SIZE <output id="subtitleScale-output">100%</output><input id="subtitleScale" type="range" min="0.85" max="1.5" step="0.05"></label>
      <label class="check-setting"><input id="reducedMotion" type="checkbox"><span><b>REDUCED MOTION</b><small>Hide weather particles and turn off water animation, grain, camera shake and airborne blood motion.</small></span></label>
      <label class="check-setting"><input id="reducedFlashes" type="checkbox"><span><b>REDUCED FLASHES</b><small>Steady emergency lights and suppress weapon flashes.</small></span></label>` },
    { label: 'City weather', icon: 'harbor', content: `<label class="select-setting">SEASON<select id="season"><option value="auto">Automatic</option><option value="spring">Spring</option><option value="summer">Summer</option><option value="autumn">Autumn</option><option value="winter">Winter</option></select></label>
      <label class="select-setting">FORECAST<select id="weather"><option value="auto">Changing fronts</option><option value="clear">Clear</option><option value="overcast">Overcast</option><option value="fog">Harbor fog</option><option value="rain">Rain</option><option value="storm">Thunderstorm</option><option value="snow">Snow</option></select></label>
      <p class="fine-print">The city opens in autumn and cycles through the year. Choose a season or forecast to hold it.</p>` },
    { label: 'Key bindings', icon: 'controller', content: `<label class="range-setting">STEERING SENSITIVITY <output id="sensitivity-output">100%</output><input id="sensitivity" type="range" min="0.5" max="1.5" step="0.05"></label><div id="binding-list" class="binding-list"></div><button class="text-button" data-action="reset-bindings">RESET CONTROLS ${sign('reset')}</button>
      <p class="fine-print">Select a key to rebind it. Escape cancels. Arrow keys remain available. M, Tab, Esc, R and zoom keys are reserved.</p>` },
  ]);
