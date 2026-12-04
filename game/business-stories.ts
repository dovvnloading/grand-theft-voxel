import type { BusinessMission, BusinessStep } from './business-types';

type StoryStep = Pick<BusinessStep, 'subject' | 'message' | 'completion' | 'event'>;
interface BusinessStory extends Pick<BusinessMission, 'briefing' | 'completion'> {
  steps: readonly StoryStep[];
}

/** Narrative overlays deliberately leave route indices and payment identities intact. */
const beat = (subject: string, message: string, completion: string, event?: readonly [string, string]): StoryStep => ({
  subject, message, completion, ...(event ? { event: { title: event[0], detail: event[1] } } : {}),
});
const story = (briefing: string, completion: string, steps: readonly StoryStep[]): BusinessStory => ({ briefing, completion, steps });

export const BUSINESS_STORIES: Readonly<Record<string, BusinessStory>> = {
  'taxi-1': story(
    'Mina kept two bookings when every other driver left. Rosa has a market stall to open; Ellis has a diner shift to cover. Give them a reason to keep our number.',
    'Rosa pins the cab number beside her stall. Ellis books again for tomorrow. Mina opens the regular dispatch book and replaces the disconnected sign.', [
      beat('Rosa Vale · stallholder', 'Rosa is at the ferry with her stall ledger. Stop at the pickup and let her settle in before leaving.', 'Rosa boards. “I used to call this yard every morning. Glad somebody answered.”', ['First boat in', 'Mina: The ferry desk rang us directly. Rosa is our first booking under new ownership.']),
      beat('Rosa Vale · stallholder', 'Take Rosa to Canal Market. She has counted the float twice; a quiet, steady ride will help.', 'Rosa steps out at the market. “Same time tomorrow, if you are still here.”'),
      beat('Ellis Ward · cook', 'Ellis is waiting at Sutter Court with a folded apron. Pull up at the court entrance.', 'Ellis boards. “Mina said you would actually turn up.”'),
      beat('Ellis Ward · cook', 'Mercer Diner is Ellis’s destination. Bring the cab to a complete stop at the handoff.', 'Ellis heads in for work and leaves the yard number with the other cooks.'),
      beat('First dispatch sheet', 'Return the cab to Cross Town. Mina wants the first two fares entered before she opens regular dispatch.', 'Mina clips both completed fares into the booking ledger.'),
    ]),
  'taxi-2': story(
    'Three small promises make a working route: Tomas to Freight, Nella home with her shopping, and Arun off duty at Mercer. Mina is rebuilding the regulars book one name at a time.',
    'Tomas books his next shift, Nella asks for the same driver, and Arun takes a card for the civic staff room. The regulars book has a full page again.', [
      beat('Tomas Hale · freight checker', 'Tomas is outside Sutter Court. He has his shift card ready; stop long enough for him to board.', 'Tomas boards, comparing his shift card with Mina’s booking slip.'),
      beat('Tomas Hale · freight checker', 'Bring Tomas to Freight Exchange. His shift starts at the yard, not at the roadside gate.', 'Tomas thanks you and offers the dispatch number to the next shift.'),
      beat('Nella Pike · gardener', 'Nella has finished shopping at Canal Market. Meet her at the marked pickup.', 'Nella boards with her shopping. “A reliable cab costs less than another missed bus.”', ['A familiar number', 'Mina: Nella used to book every Thursday. She wants to know whether we are keeping regular hours.']),
      beat('Nella Pike · gardener', 'Nella is going home to Highwater Gardens. Keep the last turn gentle.', 'Nella gets home and asks Mina to keep her Thursday booking.'),
      beat('Arun Moss · civic clerk', 'Arun is finishing at Civic Hall. His supper break is at Mercer Diner.', 'Arun boards. “The entire staff room has an opinion about cab companies.”'),
      beat('Arun Moss · civic clerk', 'Take Arun to Mercer Diner and stop at the marked drop-off.', 'Arun steps out. “I will tell them this one answers the phone.”'),
      beat('Regulars book', 'Bring the cab back. Mina is turning today’s names into standing bookings.', 'Mina marks three customers as regulars rather than one-off fares.'),
    ]),
  'taxi-3': story(
    'Ruth Bell is visiting Vesper Bay after years away. Her booking includes the memorial, the gardens, and the Palace. This is one passenger’s journey with two planned stops, not three unrelated fares.',
    'Ruth leaves a handwritten recommendation with the ferry desk. Mina wins a visitor-booking agreement, starting the yard’s first contract income.', [
      beat('Ruth Bell · returning visitor', 'Meet Ruth at the ferry. She has a folded city map from before the new districts.', 'Ruth boards. “First, the memorial. I remember the way, mostly.”'),
      beat('Ruth Bell · returning visitor', 'Take Ruth to Long Night Memorial. Stop for her planned visit; the next booking stays with you.', 'Ruth steps out to read the names. Her onward booking remains on Mina’s board.', ['A remembered street', 'Ruth: My map still shows the old road. I wanted to see what the city kept.']),
      beat('Ruth Bell · returning visitor', 'Ruth is ready at the memorial pickup. Let her board again before heading for the gardens.', 'Ruth returns. “Thank you for keeping the cab.”'),
      beat('Ruth Bell · returning visitor', 'Highwater Gardens is the second planned stop. Pull up gently for Ruth’s visit.', 'Ruth steps out at the gardens and checks the onward booking.'),
      beat('Ruth Bell · returning visitor', 'Collect Ruth from the gardens for the final leg to Blackglass Palace.', 'Ruth boards. “The trees grew. The city grew around them.”'),
      beat('Ruth Bell · returning visitor', 'Finish Ruth’s booking at Blackglass Palace. She has an evening to herself from here.', 'Ruth asks for a cab card to leave with the ferry booking desk.'),
      beat('Visitor booking agreement', 'Return to Mina. The ferry desk has called about a standing visitor service.', 'Mina adds the ferry account to the office ledger.'),
    ]),
  'taxi-4': story(
    'A missed bus connection has stranded three shift workers. Leda needs to get home from the hospital, Tomas needs the market connection, and arcade technician Eli has work at Civic Hall.',
    'The hospital, yard and arcade pass Mina’s number between their shift supervisors. Cross Town has become part of the working day again.', [
      beat('Leda Moss · ward clerk', 'Leda has finished at Vesper General. Meet her at the hospital pickup; this is a staff ride home.', 'Leda boards. “Please do not ask me how the shift went until we are moving.”', ['The missed connection', 'Mina: The staff bus has gone. These are separate booked rides; nobody needs you to race.']),
      beat('Leda Moss · ward clerk', 'Take Leda home to Sutter Court. A steady ride matters more than making up the bus timetable.', 'Leda steps out, finally putting her staff badge away.'),
      beat('Tomas Hale · yard cover', 'Tomas covered a shift at the shipyard. He is waiting at Ship Repair for his market connection.', 'Tomas boards. “You are becoming the reliable part of this rota.”'),
      beat('Tomas Hale · yard cover', 'Drop Tomas at Canal Market, where his evening errands start.', 'Tomas reaches the market and tells Mina his supervisor wants the dispatch number.'),
      beat('Eli Finch · technician', 'Eli is at Blue Hour Arcade with the next address written on a service slip.', 'Eli boards. “Arcade machines by day, civic wiring by night.”'),
      beat('Eli Finch · technician', 'Bring Eli to Civic Hall for the next booked job.', 'Eli heads to the hall and gives Cross Town’s card to the maintenance supervisor.'),
      beat('Shift-worker account', 'Return the cab. Mina is fitting the new shift bookings around the neighborhood regulars.', 'Mina posts a proper shift rota beside the phone.'),
    ]),
  'taxi-5': story(
    'The final account trial crosses three worlds: a ferry arrival bound for Crown, Nella returning home from hospital, and Maris finishing at the Palace. Treat every fare with the same care.',
    'Three account managers sign, and Mina keeps the neighborhood fares on the same board. Cross Town is fully established, with full-rate income and regular dispatch.', [
      beat('Yvonne Price · visiting buyer', 'Yvonne is arriving at the ferry with a Crown appointment. The cab booking is under her own name.', 'Yvonne boards and checks that the meter is running.'),
      beat('Yvonne Price · visiting buyer', 'Bring Yvonne to Crown Headquarters. The account trial pays for dependable service, not shortcuts.', 'Yvonne steps out and records the completed ride on the account trial.'),
      beat('Nella Pike · returning home', 'Collect Nella from Vesper General. She has a routine ride home booked with Mina.', 'Nella boards. “You remembered me from the market.”', ['The same service', 'Mina: Nella gets the same service as the Crown booking. That is the company we are building.']),
      beat('Nella Pike · returning home', 'Take Nella to Highwater Gardens. Bring the cab to a gentle stop at her handoff.', 'Nella is home. She confirms her Thursday booking is staying.'),
      beat('Maris Shaw · wardrobe dresser', 'Maris is finishing at Blackglass Palace. Collect her from the marked pickup.', 'Maris boards after folding away a theater pass.'),
      beat('Maris Shaw · wardrobe dresser', 'Maris is heading to Lantern Court. Complete the last account-trial fare there.', 'Maris leaves the cab and books the next theater closing shift.'),
      beat('Cross Town account book', 'Bring the cab home. Mina has the signed agreements ready at dispatch.', 'Mina files the last slip. “A company is people calling twice.”'),
    ]),
  'taxi-repeat-1': story(
    'Rosa has finished at the market, and Ellis needs a lift from the clinic to work. Two familiar names keep a neighborhood company alive.',
    'Both regulars reach their destinations. Mina rolls the next bookings onto the board.', [
      beat('Rosa Vale · end of market day', 'Rosa is ready at Canal Market. Her stall ledger is closed for the day.', 'Rosa boards. “Different day, same route home.”'),
      beat('Rosa Vale · end of market day', 'Bring Rosa home to Sutter Court.', 'Rosa heads home and confirms her next pickup.'),
      beat('Ellis Ward · heading to work', 'Ellis is outside Low Ward Clinic and ready for the diner run.', 'Ellis boards. “I still owe the kitchen a shift.”', ['The regulars check in', 'Mina: Both names are in the standing book now. Keep the handoffs easy.']),
      beat('Ellis Ward · heading to work', 'Drop Ellis at Mercer Diner for the next shift.', 'Ellis reaches the diner before the apron has come out of the bag.'),
      beat('Neighborhood dispatch sheet', 'Return to Cross Town and close the neighborhood round.', 'Mina files two familiar names under completed fares.'),
    ]),
  'taxi-repeat-2': story(
    'Eli is crossing from the arcade to Lantern Court; Maris has a ferry connection after her Palace shift. Keep the late connections dependable.',
    'The late bookings are complete. Mina keeps the phone staffed for the next round.', [
      beat('Eli Finch · arcade technician', 'Collect Eli at Blue Hour Arcade. The service bag is already packed.', 'Eli boards and pockets the arcade keys.'),
      beat('Eli Finch · arcade technician', 'Take Eli to Lantern Court for the next stop in his evening.', 'Eli leaves the cab and passes Mina’s number to a neighbor.'),
      beat('Maris Shaw · ferry booking', 'Maris is waiting at Blackglass Palace. Her onward trip begins at the ferry terminal.', 'Maris boards. “The costume room can wait until tomorrow.”', ['Closing-time connection', 'Mina: The Palace called this fare in before the show ended. No need to chase a timetable.']),
      beat('Maris Shaw · ferry booking', 'Bring Maris to the ferry terminal and stop for a safe exit.', 'Maris reaches the terminal and thanks you for the connection.'),
      beat('Late dispatch sheet', 'Return the cab to Mina and close the late round.', 'Mina marks the late connections complete.'),
    ]),
  'taxi-repeat-3': story(
    'Tomas, Arun and radio producer Sera have shifts at opposite ends of the city. Mina has spaced the bookings so each customer gets a proper ride.',
    'Three working-day connections complete. The regulars book keeps moving.', [
      beat('Tomas Hale · freight checker', 'Tomas is outside Sutter Court for the familiar Freight run.', 'Tomas boards. “Same gate, same shift.”'),
      beat('Tomas Hale · freight checker', 'Deliver Tomas to Freight Exchange.', 'Tomas reaches Freight and confirms his next pickup.'),
      beat('Arun Moss · civic liaison', 'Collect Arun at Civic Hall for a site visit to Ship Repair.', 'Arun boards with a folder of yard paperwork.'),
      beat('Arun Moss · civic liaison', 'Take Arun to Ship Repair for his booked meeting.', 'Arun gets out and takes the paperwork toward the yard.'),
      beat('Sera Vale · radio producer', 'Sera is finishing at Vesper Radio. She has booked a quiet ride home.', 'Sera boards. “If you hear my voice on the radio, I already recorded it.”', ['Off the air', 'Mina: Sera asked for the gardens run. Let the city do the talking for a change.']),
      beat('Sera Vale · radio producer', 'Bring Sera to Highwater Gardens.', 'Sera reaches home and turns her pager over.'),
      beat('Commuter dispatch sheet', 'Return to Cross Town to close the commuter circuit.', 'Mina enters three completed commuter bookings.'),
    ]),
  'medical-1': story(
    'Len’s independent dispatch yard needs a working stockroom and a completed transport booking. Collect sealed clinic supplies, restock Beacon, then bring Graham from Sutter to Vesper General.',
    'The stockroom is supplied and Graham’s handover is recorded. Len opens regular dispatch; Beacon has something more useful than a rescue promise: a completed day’s work.', [
      beat('Mila Tran · clinic supply cases', 'Mila has Beacon’s sealed supply cases at Low Ward Clinic. Park the ambulance close and collect them on foot.', 'Mila hands over the cases and keeps a copy of the stock sheet.'),
      beat('Beacon opening stock', 'Bring the cases to Beacon’s dispatch desk. Step out to complete the stockroom handover.', 'Len signs the stock sheet. The empty shelves have a delivery against them.', ['The first restock', 'Len: Those cases were set aside before we knew whether the yard would stay open. Thank Mila when we see her again.']),
      beat('Graham Pell · booked transfer', 'Graham is waiting at Sutter Court for a scheduled, stable transfer. Stop for the boarding handover.', 'Graham’s booking is confirmed and he is aboard for Vesper General.'),
      beat('Graham Pell · booked transfer', 'Take Graham to Vesper General. Keep the ambulance steady and stop fully for the receiving crew.', 'The receiving crew accepts Graham’s handover and closes the transport booking.'),
      beat('Beacon opening dispatch sheet', 'Return the ambulance to Beacon. Len will close the first completed dispatch sheet.', 'Len enters the supply delivery and transport on the same completed sheet.'),
    ]),
  'medical-2': story(
    'Adela has a clinic appointment; Iris has a booked journey home after discharge. These are stable scheduled transfers. Len wants calm handovers and familiar names in the booking ledger.',
    'Both transfers close with clear handovers. The clinic restores Beacon to its regular transport list.', [
      beat('Adela Wynn · clinic appointment', 'Adela is waiting at Sutter Court for Low Ward Clinic. Stop at the pickup for boarding.', 'Adela is aboard. The crew confirms her appointment destination.'),
      beat('Adela Wynn · clinic appointment', 'Bring Adela to Low Ward Clinic. Finish the handover with the ambulance stationary.', 'The clinic accepts Adela’s booking and records the completed journey.'),
      beat('Iris Keene · booked ride home', 'Iris is ready at Vesper General for her arranged ride home.', 'Iris is aboard. “The gardens, please. I have been looking forward to that.”', ['Ready to go home', 'Len: The hospital has already cleared this transport. Take the ordinary route and keep it comfortable.']),
      beat('Iris Keene · booked ride home', 'Take Iris to Highwater Gardens and stop gently for the handover.', 'Iris reaches home; the crew closes the transport sheet.'),
      beat('Clinic transport account', 'Return to Beacon. Len has news from the clinic booking desk.', 'Len puts the restored clinic account back on the dispatch board.'),
    ]),
  'medical-3': story(
    'Two planned transfers are on hold for a vehicle: Omar at Ship Repair and Iris at the gardens. Complete each hospital handover separately, then collect the clinic stock order before returning.',
    'The waiting transport board is clear and the supply run is signed off. Beacon’s first hospital coverage agreement starts half-rate contract income.', [
      beat('Omar Voss · scheduled assessment', 'Omar is waiting at Ship Repair for his scheduled hospital transport. Stop for the crew handover.', 'Omar is aboard and his transport destination is confirmed.'),
      beat('Omar Voss · scheduled assessment', 'Bring Omar to Vesper General. The receiving crew will close this booking before the next call.', 'Omar’s transport is handed over. This booking is complete.'),
      beat('Iris Keene · follow-up booking', 'Iris has a follow-up at Vesper General. Collect her at Highwater Gardens.', 'Iris is aboard and recognizes the Beacon crew.', ['A known passenger', 'Len: Iris is back on the schedule. Familiar faces are part of the service.']),
      beat('Iris Keene · follow-up booking', 'Take Iris to Vesper General and finish the second receiving handover.', 'The hospital confirms Iris’s arrival. Both held bookings are clear.'),
      beat('Mila Tran · replenishment cases', 'Mila has the replenishment cases at Low Ward Clinic. Collect the sealed order on foot.', 'Mila releases the prepared cases against Beacon’s stock sheet.'),
      beat('Beacon replenishment stock', 'Deliver the replenishment cases to Beacon’s desk with the ambulance parked nearby.', 'Len records the cases in the stockroom ledger.'),
      beat('Hospital coverage agreement', 'Bring the ambulance to Beacon’s return point. Len will close the agreement trial.', 'Len confirms the hospital coverage agreement and its first income tier.'),
    ]),
  'medical-4': story(
    'The Palace community matinee needs its prepared support kit delivered. A stable transport booking follows the event, then Vesper General has replacement stock for Beacon. Keep the three handovers distinct.',
    'The Palace has its signed kit sheet, Kit’s transport is closed, and replacement supplies are home. The event coordinator asks Beacon to cover the next community booking.', [
      beat('Palace support kit', 'Collect the sealed event kit from Mila at Low Ward Clinic. The Palace coordinator is expecting it.', 'The prepared event kit is signed out to Beacon.'),
      beat('Dara Holt · Palace coordinator', 'Deliver the event kit to Dara at Blackglass Palace. Step out to record the handover.', 'Dara signs for the kit and confirms the transport pickup.', ['Matinee cover', 'Dara: The community show has its own schedule. The kit delivery and passenger booking are separate entries.']),
      beat('Kit Ames · scheduled transport', 'Kit’s stable transport booking is ready at Blackglass Palace. Stop for boarding.', 'Kit is aboard; the crew confirms Vesper General as the destination.'),
      beat('Kit Ames · scheduled transport', 'Bring Kit to Vesper General and complete the receiving handover.', 'The receiving crew accepts Kit and closes the transport booking.'),
      beat('Hospital replacement stock', 'The hospital stores desk has Beacon’s replacement cases. Park close and collect them on foot.', 'The hospital stock sheet is signed and the replacement cases are loaded.'),
      beat('Beacon event-cover restock', 'Deliver the replacement stock to Len at Beacon’s desk.', 'Len records the replacement cases against the event-cover job.'),
      beat('Event coverage sheet', 'Return the ambulance to close the Palace cover shift.', 'Len files the event delivery, transport and restock as three completed entries.'),
    ]),
  'medical-5': story(
    'The hospital’s renewal trial combines a supply delivery with three scheduled transfers. Graham, Iris and Kit already know Beacon. Let consistent handovers make the case for a permanent agreement.',
    'The final hospital handover closes the renewal trial. Len confirms the signed agreement over dispatch: Beacon remains independent, with full-rate contract income.', [
      beat('Hospital renewal stock order', 'Collect the hospital’s sealed supply order from Low Ward Clinic. This starts the agreement review.', 'Mila releases the order and its matching manifest.'),
      beat('Hospital receiving stores', 'Deliver the supply order to Vesper General on foot with the ambulance nearby.', 'The hospital stores desk signs the first entry on the renewal sheet.'),
      beat('Graham Pell · return appointment', 'Collect Graham from Sutter Court for his scheduled return appointment.', 'Graham is aboard. The crew recognizes the name on the renewal sheet.'),
      beat('Graham Pell · return appointment', 'Bring Graham to Vesper General and complete his handover before the next booking.', 'Graham’s transport is complete and recorded.'),
      beat('Iris Keene · journey home', 'Iris is ready at Vesper General for a booked journey home. Keep the vehicle still for boarding.', 'Iris is aboard for Highwater Gardens.', ['Every booking counts', 'Len: The review includes everyday work. No special run, no special treatment; just complete each handover.']),
      beat('Iris Keene · journey home', 'Take Iris home to Highwater Gardens.', 'Iris reaches home and the crew closes her booking.'),
      beat('Kit Ames · Palace booking', 'The last scheduled pickup is Kit at Blackglass Palace. Meet the crew at the marked stop.', 'Kit is aboard for the final hospital leg.'),
      beat('Kit Ames · final renewal handover', 'Bring Kit to Vesper General. This hospital handover closes the trial; no depot return is required.', 'The hospital signs the final transport entry. Len confirms the renewal by radio.', ['Agreement ready', 'Len: The reviewer has the supply sheet and the earlier handovers. Finish this booking and the agreement is ours.']),
    ]),
  'medical-repeat-1': story(
    'Adela has a clinic appointment and Graham is booked at Vesper General. Carry one passenger at a time and close each receiving handover.',
    'Both appointment transports are complete. Len rolls the next scheduled bookings onto dispatch.', [
      beat('Adela Wynn · clinic booking', 'Collect Adela at Sutter Court for Low Ward Clinic.', 'Adela is aboard and the destination is confirmed.'),
      beat('Adela Wynn · clinic booking', 'Bring Adela to Low Ward Clinic for the receiving handover.', 'The clinic accepts Adela’s booking.'),
      beat('Graham Pell · hospital booking', 'Graham is waiting at Highwater Gardens for Vesper General.', 'Graham is aboard for the hospital.', ['Scheduled cover', 'Len: Both appointments are routine bookings. Take the time to stop properly at each handover.']),
      beat('Graham Pell · hospital booking', 'Bring Graham to Vesper General and stop for the crew handover.', 'The hospital closes Graham’s transport booking.'),
      beat('Appointment dispatch sheet', 'Return to Beacon to close the appointment round.', 'Len files both completed appointment transports.'),
    ]),
  'medical-repeat-2': story(
    'This round carries supplies throughout: a sealed clinic order to the hospital, then Beacon’s replenishment back from hospital stores. Match each load to its receiving desk.',
    'The hospital order and Beacon replenishment are both signed for. Len closes a clear stock sheet.', [
      beat('Clinic-to-hospital supply order', 'Mila has the hospital order ready at Low Ward Clinic. Collect it on foot.', 'The hospital order is loaded with its manifest.'),
      beat('Hospital receiving manifest', 'Hand over the clinic order at Vesper General.', 'Hospital stores signs for the clinic order.'),
      beat('Beacon replenishment cases', 'Collect Beacon’s separate replenishment cases from hospital stores.', 'The Beacon replenishment is loaded under its own stock number.', ['Two separate manifests', 'Len: The delivered order stays with the hospital. This collection is our yard’s stock.']),
      beat('Beacon receiving stock', 'Deliver the replenishment cases at Beacon’s desk.', 'Len checks the replenishment against the yard ledger.'),
      beat('Supply cover sheet', 'Return the ambulance to close the supply round.', 'Len files the two receiving signatures together.'),
    ]),
  'medical-repeat-3': story(
    'Omar needs Vesper General, Kit has a clinic booking, and Adela has an arranged ride home to Sutter. Three stable transfers, each with its own boarding and receiving handover.',
    'All three evening transports are closed. Beacon hands a clear board to the next crew.', [
      beat('Omar Voss · hospital transport', 'Collect Omar at Ship Repair for Vesper General.', 'Omar is aboard for the hospital.'),
      beat('Omar Voss · hospital transport', 'Bring Omar to Vesper General and finish the handover.', 'Omar’s hospital transport is complete.'),
      beat('Kit Ames · clinic transport', 'Collect Kit at Blackglass Palace for Low Ward Clinic.', 'Kit is aboard for the clinic.'),
      beat('Kit Ames · clinic transport', 'Bring Kit to Low Ward Clinic for the receiving crew.', 'The clinic signs off Kit’s transport.'),
      beat('Adela Wynn · booked ride home', 'Adela is ready at Vesper General for a booked ride home to Sutter Court.', 'Adela is aboard for the last leg of the round.', ['Last booking on the board', 'Len: The next crew is checking in. Close this handover and bring the ambulance home.']),
      beat('Adela Wynn · booked ride home', 'Take Adela to Sutter Court and stop gently for the handover.', 'Adela is home and her transport sheet is closed.'),
      beat('Evening handover board', 'Return to Beacon and clear the evening dispatch sheet.', 'Len hands the next crew a board without unfinished bookings.'),
    ]),
  'recovery-1': story(
    'Jo has one supplier willing to extend credit and one stranded market customer. Collect the starter kit, inspect Della’s car on foot, repair it, and bring the unused stock back to Patchwork.',
    'Della’s car is repaired and the starter stock is on Jo’s shelves. The garage shutters stay open, and regular callouts are available.', [
      beat('Union starter kit', 'Union Garage has Jo’s starter kit ready. Park the service pickup close and collect it on foot.', 'The starter kit is loaded against Patchwork’s first supplier account.'),
      beat('Della Quinn · market car', 'Della’s car will not start at Canal Market. Park nearby, get out and inspect the marked customer vehicle.', 'Inspection recorded: worn battery connections. Jo confirms the repair procedure.', ['A customer watching', 'Della: I called the number on the old garage sign. Did not know whether anyone would answer.']),
      beat('Della Quinn · market car', 'Stay beside Della’s car to finish the connection repair. Moving away interrupts the work.', 'Della’s vehicle is repaired. “Tell Jo the sign still works.”'),
      beat('Unused starter stock', 'Bring the unused starter stock to Patchwork’s desk. Jo wants it entered before the next call.', 'Jo shelves the unused stock and records what the repair consumed.'),
      beat('Patchwork first job sheet', 'Return the service pickup to close the first callout.', 'Jo hangs the completed job sheet above the workbench.'),
    ]),
  'recovery-2': story(
    'Three no-start calls share a symptom, not a customer: Reece at Sutter, Owen at the ferry, and Eli at the arcade. Inspect each physical car before repairing it; Jo has the standard service kit ready.',
    'Three separately inspected cars are repaired. Jo adds the callers’ neighborhoods to the regular coverage board.', [
      beat('Reece Lane · Sutter car', 'Reece is stranded at Sutter Court. Inspect the marked car on foot with the service pickup nearby.', 'Inspection recorded: the battery has run flat after a light was left on.'),
      beat('Reece Lane · Sutter car', 'Stay beside Reece’s car to complete the battery service.', 'Reece’s car is repaired. He checks the cabin light before thanking you.'),
      beat('Owen Dace · ferry car', 'Owen’s car is waiting at the ferry terminal. Inspect it before choosing the repair.', 'Inspection recorded: a loose battery connection, not a second flat battery.', ['Similar call, different fault', 'Jo: Owen described the same click as Reece. The inspection tells us what this car actually needs.']),
      beat('Owen Dace · ferry car', 'Complete the connection repair beside Owen’s marked car.', 'Owen’s vehicle is repaired and the ferry call is closed.'),
      beat('Eli Finch · arcade car', 'Eli finished fixing the arcade machines and found his own car would not start. Inspect it on foot.', 'Inspection recorded: a worn starting lead. Jo has the matching service part.'),
      beat('Eli Finch · arcade car', 'Remain beside Eli’s car to complete the starting-lead repair.', 'Eli’s car is repaired. “Good to know somebody fixes the technician’s things.”'),
      beat('Three-call service record', 'Return to Patchwork. Jo is separating the three fault reports in the customer book.', 'Jo records three inspections and three completed repairs.'),
    ]),
  'recovery-3': story(
    'The shipyard and Freight want their vans serviced with the right parts. Collect a reclaimed hardware kit from Scrapworks and checked service parts from Union before touching either customer vehicle.',
    'Both fleet vans have completed inspection and repair records. The maintenance account starts paying half-rate business income.', [
      beat('Scrapworks reclaimed hardware', 'Scrapworks has the reclaimed hardware kit ready. Collect the marked order on foot.', 'The reclaimed hardware is loaded with its parts sheet.'),
      beat('Union checked service parts', 'Union Garage has the matching checked service parts. Collect this second order before the fleet calls.', 'The checked parts are loaded; both kits are accounted for.', ['Match the parts sheet', 'Jo: Scrapworks supplied the hardware. Union checked the service parts. Keep the two orders together on the job sheet.']),
      beat('Omar Voss · shipyard van', 'Omar has parked the shipyard’s van for service. Inspect the marked vehicle on foot.', 'Inspection recorded: the van’s charging connection needs the checked service kit.'),
      beat('Omar Voss · shipyard van', 'Finish the repair beside the shipyard van. Keep the company pickup close to the work.', 'The shipyard van is repaired and Omar signs its maintenance entry.'),
      beat('Tomas Hale · freight van', 'Tomas has the Freight van ready. Inspect this vehicle separately from the shipyard call.', 'Inspection recorded: damaged mounting hardware on the Freight van.'),
      beat('Tomas Hale · freight van', 'Remain beside the Freight van to finish the hardware repair.', 'The Freight van is repaired and its service entry is signed.'),
      beat('Fleet maintenance account', 'Return to Patchwork with both signed fleet entries.', 'Jo opens the maintenance account and files the two different fault reports.'),
    ]),
  'recovery-4': story(
    'Jo has a trial rota from a fleet manager: Freight, Ship Repair, then the Civic Hall pool car. Load the kit and inspect every vehicle individually. The paperwork is part of earning the regular contract.',
    'Three fleet records are complete. The manager gives Jo a regular service slot, and the garage’s next week finally has a shape.', [
      beat('Fleet-day service kit', 'Collect the fleet-day kit at Union Garage. Jo has matched it to all three bookings.', 'The full fleet-day kit is loaded.'),
      beat('Tomas Hale · freight van', 'Inspect the marked van at Freight Exchange before beginning the first fleet repair.', 'Inspection recorded: the Freight van has a worn accessory connection.'),
      beat('Tomas Hale · freight van', 'Complete the connection repair beside the Freight van.', 'The Freight van is repaired and its job entry is signed.'),
      beat('Omar Voss · shipyard van', 'Inspect the next marked van at Ship Repair. Do not carry the previous diagnosis across.', 'Inspection recorded: the shipyard van needs its service mounting replaced.', ['The manager calls', 'Jo: The fleet manager is asking whether each van gets its own inspection. Keep doing exactly that.']),
      beat('Omar Voss · shipyard van', 'Stay beside the shipyard van to finish its mounting repair.', 'The shipyard van is repaired and its separate report is closed.'),
      beat('Arun Moss · civic pool car', 'Arun has the Civic Hall pool car waiting. Inspect the marked car on foot.', 'Inspection recorded: a deteriorated starting connection on the pool car.'),
      beat('Arun Moss · civic pool car', 'Finish the civic pool car’s repair while standing beside it.', 'The civic pool car is repaired. Arun adds the final signature.'),
      beat('Fleet manager’s trial rota', 'Bring the service pickup back to Jo with all three entries complete.', 'Jo pins the regular service rota beside the garage phone.'),
    ]),
  'recovery-5': story(
    'The final coverage trial mixes Nella’s private car, Maris’s Lantern car, and a Freight van. Pick up the kit, finish each inspection and repair, then bring Jo a complete record across all three customers.',
    'The coverage trial is complete and the maintenance agreement is signed. Patchwork reaches full-rate income while keeping room on the board for individual callers.', [
      beat('Coverage trial parts kit', 'Union has the trial kit ready. Collect it before taking the three callouts.', 'Jo’s final coverage kit is loaded.'),
      beat('Nella Pike · gardens car', 'Nella’s car is stranded at Highwater Gardens. Inspect it beside the marked vehicle.', 'Inspection recorded: a failed battery connection on Nella’s car.'),
      beat('Nella Pike · gardens car', 'Finish Nella’s connection repair on foot beside the car.', 'Nella’s car is repaired. She asks whether Jo still takes ordinary callers.'),
      beat('Maris Shaw · Lantern car', 'Inspect Maris’s car at Lantern Court. The theater pass on the dash is hers, not a fleet permit.', 'Inspection recorded: a worn starting component on Maris’s car.', ['Keep the local calls', 'Jo: Tell Nella we always take ordinary callers. The contract is supposed to keep the garage open for them.']),
      beat('Maris Shaw · Lantern car', 'Remain beside Maris’s car to complete the repair.', 'Maris’s car is repaired and the Lantern call is signed off.'),
      beat('Tomas Hale · final fleet van', 'Inspect the marked Freight van for the last entry on the coverage trial.', 'Inspection recorded: the Freight van’s service connection needs replacement.'),
      beat('Tomas Hale · final fleet van', 'Finish the Freight van’s repair beside the vehicle.', 'The van is repaired. Tomas signs the last trial entry.'),
      beat('Patchwork coverage agreement', 'Return to Jo. The final agreement is waiting on the dispatch desk.', 'Jo files the agreement beneath the first market job sheet.'),
    ]),
  'recovery-repeat-1': story(
    'Della at the market and Reece at Sutter have called Patchwork. Two local cars, two separate inspections, and the standard kit already in the service pickup.',
    'Both local callouts are closed. Jo keeps the callers’ records for the next service.', [
      beat('Della Quinn · market callout', 'Inspect Della’s marked car at Canal Market.', 'Inspection recorded: the market car needs a service connection repaired.'),
      beat('Della Quinn · market callout', 'Complete the repair beside Della’s car.', 'Della’s car is repaired and the market call is closed.'),
      beat('Reece Lane · Sutter callout', 'Inspect Reece’s marked car at Sutter Court.', 'Inspection recorded: a worn starting lead.', ['Neighborhood cover', 'Jo: Two names from the old customer book. Keep the service reports; they help the next call.']),
      beat('Reece Lane · Sutter callout', 'Remain beside Reece’s car to finish the starting-lead repair.', 'Reece’s car is repaired and the Sutter call is closed.'),
      beat('Local callout sheet', 'Return the service pickup to Patchwork.', 'Jo files both local service records.'),
    ]),
  'recovery-repeat-2': story(
    'Union has a service kit for the two dockside vans. Collect it, inspect the shipyard vehicle, then inspect the Freight vehicle. Each van has its own service record.',
    'Both dockside vans are repaired and signed back to their crews.', [
      beat('Dockside service kit', 'Collect the dockside kit at Union Garage on foot.', 'The dockside kit is loaded.'),
      beat('Omar Voss · shipyard service', 'Inspect Omar’s marked van at Ship Repair.', 'Inspection recorded: worn service mounting hardware.'),
      beat('Omar Voss · shipyard service', 'Stay beside the shipyard van to finish its repair.', 'The shipyard van is repaired and signed off.'),
      beat('Tomas Hale · Freight service', 'Inspect the marked van at Freight Exchange.', 'Inspection recorded: a damaged charging connection.', ['Handover between crews', 'Jo: The van belongs to the next shift when the repair is signed off. Leave a clear entry for them.']),
      beat('Tomas Hale · Freight service', 'Complete the Freight van’s connection repair on foot.', 'The Freight van is repaired and signed back to the crew.'),
      beat('Dockside maintenance sheet', 'Return to Patchwork with both completed dockside entries.', 'Jo files the dockside maintenance sheet.'),
    ]),
  'recovery-repeat-3': story(
    'Owen at the ferry, Nella at the gardens, and Maris at Lantern Court need the service pickup. Three individual calls make a citywide round.',
    'All three cars are repaired. Jo clears the citywide call board for the next round.', [
      beat('Owen Dace · ferry callout', 'Inspect Owen’s marked car at the ferry terminal.', 'Inspection recorded: the ferry car needs a starting connection repaired.'),
      beat('Owen Dace · ferry callout', 'Finish Owen’s connection repair beside the car.', 'Owen’s car is repaired and the ferry call is closed.'),
      beat('Nella Pike · gardens callout', 'Inspect Nella’s car at Highwater Gardens.', 'Inspection recorded: a worn service lead.'),
      beat('Nella Pike · gardens callout', 'Remain beside Nella’s car to complete its repair.', 'Nella’s car is repaired and the gardens call is closed.'),
      beat('Maris Shaw · Lantern callout', 'Inspect Maris’s marked car at Lantern Court.', 'Inspection recorded: a failed accessory connection.', ['Last call across town', 'Jo: Maris kept the booking with us. Finish the inspection and we can clear the whole board.']),
      beat('Maris Shaw · Lantern callout', 'Complete Maris’s repair on foot beside the car.', 'Maris’s car is repaired and the final call is closed.'),
      beat('Citywide coverage sheet', 'Bring the service pickup back to Patchwork.', 'Jo clears the three-call coverage sheet.'),
    ]),
  'courier-1': story(
    'Ada has two neighborhood parcels and a returns shelf nobody trusts. Deliver the market and Sutter orders, collect a misaddressed packet at Sutter, and put it into the right hands at Civic Hall.',
    'Two deliveries and one corrected return have matching signatures. Ada clears the first shelf of the returns pile and opens regular dispatch.', [
      beat('Two neighborhood parcels', 'Collect Ada’s market and Sutter parcels at Harbor Parcel. Park the van close and check the load on foot.', 'Both neighborhood parcels are loaded against the route sheet.'),
      beat('Rosa Vale · stall labels', 'Deliver Rosa’s parcel of stall labels to Canal Market. Step out for her signature.', 'Rosa signs for the stall labels. “I thought these had disappeared into the depot.”'),
      beat('Reece Lane · household parcel', 'Deliver Reece’s household parcel at Sutter Court.', 'Reece signs, then asks about a second packet with the wrong address.'),
      beat('Misaddressed Civic packet', 'Reece has a separate packet addressed to Civic Hall. Collect it on foot for the corrected delivery.', 'The Civic packet is collected under a corrected-address entry.', ['Address corrected', 'Ada: Reece has read the label to us. The next delivery is Civic Hall, not another Sutter doorstep.']),
      beat('Arun Moss · corrected packet', 'Hand the corrected packet to Arun at Civic Hall and record the signature.', 'Arun signs for the packet. Its return label is finally crossed out.'),
      beat('Returns-shelf route sheet', 'Return the van to Harbor Parcel. Ada wants every signature against the original labels.', 'Ada clears the completed labels from the returns shelf.'),
    ]),
  'courier-2': story(
    'Union’s workshop has three fragile consignments: garden fittings, Palace pieces and radio parts. Deliver each on foot, then bring the radio station’s empty transport crates back to Ada.',
    'Three fragile consignments are signed for and the reusable crates are back at the depot. Ada can accept careful-cargo bookings with a complete paper trail.', [
      beat('Three fragile workshop consignments', 'Collect the three prepared workshop consignments at Union Garage. Their labels identify the gardens, Palace and radio station.', 'All three fragile consignments are loaded against separate receiving names.'),
      beat('Nella Pike · garden fittings', 'Deliver Nella’s boxed garden fittings at Highwater Gardens. Park close and hand them over on foot.', 'Nella signs for the garden fittings.'),
      beat('Dara Holt · Palace pieces', 'Deliver Dara’s workshop pieces at Blackglass Palace. Keep the van steady on the approach.', 'Dara signs for the Palace consignment and keeps its packing list.'),
      beat('Sera Vale · radio components', 'Deliver Sera’s boxed components at Vesper Radio and complete the signature.', 'Sera signs for the components and points out the empty transport crates.'),
      beat('Radio return crates', 'Collect the station’s reusable crates. These are a return load, separate from the completed components delivery.', 'The empty crates are collected for Ada’s depot.', ['The packaging comes back', 'Ada: Those crates belong to our return stock. Bring them home; the next careful shipment will use them.']),
      beat('Depot reusable packing stock', 'Deliver the return crates to Ada at Harbor Parcel on foot.', 'Ada records the returned crates as reusable depot stock.'),
      beat('Careful-cargo route sheet', 'Return the van to close the careful-cargo route.', 'Ada files three receiving signatures and the crate return.'),
    ]),
  'courier-3': story(
    'Collect prepared meal trays from the Mercer pickup and the market’s packed orders, then deliver to Ship Repair, Freight and Vesper Radio. Two collections supply three separately labeled workplace orders.',
    'Three workplaces have signed for their orders. Ada wins a recurring commercial route, starting half-rate contract income.', [
      beat('Mercer prepared meal trays', 'Collect the prepared trays at the Mercer Diner pickup. The workplace names are on the route sheet.', 'The Mercer trays are loaded with their order labels.'),
      beat('Market packed orders', 'Collect the remaining packed orders at Canal Market before starting the workplace deliveries.', 'The market orders complete the three labeled workplace consignments.', ['Three receiving desks', 'Ada: Freight asked us to keep its order separate from the shipyard’s. Match the labels when you hand over.']),
      beat('Omar Voss · shipyard order', 'Deliver the shipyard’s labeled order to Omar at Ship Repair.', 'Omar signs for the shipyard order and takes the trays for the crew.'),
      beat('Tomas Hale · Freight order', 'Deliver the Freight order to Tomas at Freight Exchange.', 'Tomas signs for the Freight order. The labels match his booking.'),
      beat('Sera Vale · station order', 'Deliver the final workplace order to Sera at Vesper Radio.', 'Sera signs for the station order and asks about making this a regular run.'),
      beat('Workplace delivery agreement', 'Return the van to Ada with all three workplace signatures.', 'Ada adds the recurring workplace account to the depot ledger.'),
    ]),
  'courier-4': story(
    'Ada has four separate deliveries and one return collection: clinic stationery, archive folders, title-office envelopes and arcade parts. Collect the arcade’s return case only after its delivery is signed.',
    'Five receiving entries match the manifest, including the arcade return through Freight. Ada’s commercial customers trust the depot with complicated routes again.', [
      beat('Four-stop commercial manifest', 'Collect Ada’s four labeled consignments at Harbor Parcel. The return case will be collected later at the arcade.', 'All four outbound consignments are loaded against the manifest.'),
      beat('Mila Tran · clinic stationery', 'Hand the clinic stationery to Mila at Low Ward Clinic.', 'Mila signs for the stationery and keeps the clinic copy.'),
      beat('Devon Ashe · archive folders', 'Deliver the archive folders at Dispatch Archive. Step out for Devon’s signature.', 'Devon signs for the archive folders without mixing them into the returns stack.'),
      beat('Imani Reed · title-office envelopes', 'Deliver Imani’s sealed office envelopes at the Title Office.', 'Imani signs for the sealed envelopes.'),
      beat('Eli Finch · arcade parts', 'Deliver Eli’s replacement parts at Blue Hour Arcade.', 'Eli signs for the replacement parts and has the old assembly packed separately.'),
      beat('Arcade return assembly', 'Collect Eli’s boxed return assembly. The return label goes to Freight Exchange.', 'The return assembly is loaded under its own collection entry.', ['Delivery becomes collection', 'Ada: Eli’s replacement stays at the arcade. The boxed old assembly is the return for Freight.']),
      beat('Tomas Hale · arcade return', 'Deliver the arcade return assembly to Tomas at Freight Exchange.', 'Tomas signs the return assembly into Freight’s outgoing stock.'),
      beat('Complete commercial manifest', 'Return to Ada. Every outbound parcel and the return collection must have its own signature.', 'Ada reconciles the commercial manifest without an unmatched label.'),
    ]),
  'courier-5': story(
    'The account trial combines hospital supplies and a Civic order from Freight, then two shop consignments and Ada’s agreement packet from the market. Seven handoffs decide whether Harbor Parcel gets a lasting commercial account.',
    'Every order reaches its receiving desk and the agreement packet is signed. Ada’s commercial account reaches full-rate income; the returns shelf stays clear.', [
      beat('Freight priority consignments', 'Collect the hospital supply cases and Civic order at Freight Exchange. Both are already labeled.', 'The two Freight consignments are loaded with separate receiving entries.'),
      beat('Vesper General supply desk', 'Deliver the hospital supply cases at Vesper General on foot.', 'Hospital stores signs for the cases and keeps its manifest copy.'),
      beat('Arun Moss · Civic order', 'Deliver the separate Civic order to Arun at Civic Hall.', 'Arun signs for the Civic order. The Freight collections are complete.'),
      beat('Market orders and agreement packet', 'Collect the Lantern order, Palace order and Ada’s sealed agreement packet at Canal Market.', 'Both shop orders and the agreement packet are loaded under three labels.', ['The last collection', 'Ada: The packet for Crown is our agreement. Give it the same care as the two shop orders beside it.']),
      beat('Maris Shaw · Lantern order', 'Hand over the Lantern consignment to Maris at Lantern Court.', 'Maris signs for the Lantern order.'),
      beat('Dara Holt · Palace order', 'Deliver Dara’s consignment at Blackglass Palace.', 'Dara signs for the Palace order. Only the agreement packet remains.'),
      beat('Yvonne Price · agreement packet', 'Deliver Ada’s sealed agreement packet to Yvonne at Crown Headquarters and obtain the signature.', 'Yvonne signs for the agreement packet and confirms the commercial account.'),
      beat('Harbor Parcel agreement sheet', 'Return the van to Ada. The signed account is ready to enter in the depot ledger.', 'Ada files the agreement beside the first corrected-address label.'),
    ]),
  'courier-repeat-1': story(
    'Ada has three neighborhood parcels for the market, Sutter and Mercer. Load the complete set at the depot and give each recipient their own signed handover.',
    'All three neighborhood parcels are signed for. Ada rolls the local route sheet onto the next dispatch.', [
      beat('Three neighborhood parcels', 'Collect the market, Sutter and Mercer parcels at Harbor Parcel.', 'All three neighborhood parcels are loaded.'),
      beat('Rosa Vale · market parcel', 'Deliver Rosa’s labeled parcel at Canal Market.', 'Rosa signs for her market parcel.'),
      beat('Reece Lane · Sutter parcel', 'Deliver Reece’s labeled parcel at Sutter Court.', 'Reece signs for the Sutter parcel.', ['The familiar round', 'Ada: Same three stops, three separate labels. Keep the signatures with the route sheet.']),
      beat('Mercer receiving parcel', 'Deliver the Mercer parcel at the diner’s marked handoff.', 'The Mercer parcel is signed for at the receiving point.'),
      beat('Local parcel route sheet', 'Return the van to Harbor Parcel.', 'Ada closes the three-stop neighborhood manifest.'),
    ]),
  'courier-repeat-2': story(
    'Union has three fragile consignments for the radio station, Palace and gardens. The careful-driving target is an optional bonus; every completed receiving handover still earns the route’s base pay.',
    'All three fragile consignments have receiving signatures. Ada closes the careful-cargo manifest.', [
      beat('Three fragile consignments', 'Collect the radio, Palace and gardens consignments at Union Garage.', 'The three fragile consignments are loaded.'),
      beat('Sera Vale · radio consignment', 'Deliver Sera’s labeled consignment at Vesper Radio.', 'Sera signs for the radio consignment.'),
      beat('Dara Holt · Palace consignment', 'Deliver Dara’s labeled consignment at Blackglass Palace.', 'Dara signs for the Palace consignment.', ['Keep the load steady', 'Ada: The remaining crate is for the gardens. There is no reward for cutting the last corner.']),
      beat('Nella Pike · gardens consignment', 'Deliver Nella’s final consignment at Highwater Gardens.', 'Nella signs for the gardens consignment.'),
      beat('Fragile-cargo manifest', 'Return the van to Harbor Parcel to close the manifest.', 'Ada files all three receiving signatures.'),
    ]),
  'courier-repeat-3': story(
    'One depot parcel goes to the clinic. After that, collect an archive return for Freight and a shipyard return for Harbor Parcel. Each collection starts after the previous load is handed over.',
    'The clinic delivery and both return collections are signed for. No consignment is left riding around in the van.', [
      beat('Clinic outbound parcel', 'Collect the clinic parcel at Harbor Parcel.', 'The clinic outbound parcel is loaded.'),
      beat('Mila Tran · clinic parcel', 'Deliver the clinic parcel to Mila at Low Ward Clinic.', 'Mila signs for the clinic parcel.'),
      beat('Devon Ashe · archive return', 'Collect Devon’s labeled return case at Dispatch Archive.', 'The archive return case is loaded for Freight.', ['Returns with destinations', 'Ada: A return is still somebody’s delivery. Devon’s case goes to Freight; the next collection comes home.']),
      beat('Tomas Hale · archive return', 'Hand the archive return case to Tomas at Freight Exchange.', 'Tomas signs the archive return into Freight’s stock.'),
      beat('Omar Voss · shipyard return', 'Collect Omar’s return case at Ship Repair for Harbor Parcel.', 'The shipyard return case is loaded for the depot.'),
      beat('Ada Finch · depot return', 'Deliver the shipyard return case to Ada at Harbor Parcel.', 'Ada signs the shipyard return into the depot.'),
      beat('Completed return manifest', 'Return the van to close the returns route.', 'Ada files the two return receipts alongside the outbound delivery.'),
    ]),
};
