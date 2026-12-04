import { CITY_LANDMARKS } from './city-content';
import { BUSINESS_PROPERTIES, VESPER_HOSPITAL } from './business-properties';
import { BUSINESS_STORIES } from './business-stories';
import type { BusinessDefinition, BusinessId, BusinessMission, BusinessStep, BusinessStepAction } from './business-types';

/** These public forecourts already have street access; no job targets a roof. */
const cityPlace = (id: string) => CITY_LANDMARKS.find(place => place.id === id)!;
const propertyPlace = (id: BusinessId) => {
  const property = BUSINESS_PROPERTIES.find(place => place.id === id)!;
  return { name: property.name, position: property.desk };
};

const DESTINATIONS = {
  Ferry: cityPlace('ferry-terminal'),
  Diner: cityPlace('mercer-diner'),
  Shipyard: cityPlace('ship-repair'),
  Clinic: cityPlace('low-ward-clinic'),
  Memorial: cityPlace('long-night-memorial'),
  Market: cityPlace('canal-market'),
  Sutter: cityPlace('sutter-court'),
  Union: cityPlace('union-garage'),
  Freight: cityPlace('freight-exchange'),
  Scrapworks: cityPlace('scrapworks'),
  Civic: cityPlace('civic-hall'),
  Archive: cityPlace('dispatch-archive'),
  Radio: cityPlace('vesper-radio'),
  Crown: cityPlace('crown-headquarters'),
  Gardens: cityPlace('highwater-gardens'),
  Title: cityPlace('title-office'),
  Palace: cityPlace('blackglass-palace'),
  Arcade: cityPlace('blue-hour-arcade'),
  Lantern: cityPlace('lantern-court'),
  Hospital: VESPER_HOSPITAL,
  Taxi: propertyPlace('taxi'),
  Medical: propertyPlace('medical'),
  Recovery: propertyPlace('recovery'),
  Courier: propertyPlace('courier'),
};
type Destination = keyof typeof DESTINATIONS;
type RouteStop = readonly [BusinessStepAction, Destination];

const HOLD_SECONDS: Record<BusinessStepAction, number> = {
  pickup: 2, dropoff: 2, load: 3, deliver: 3, inspect: 3, repair: 6, return: 2,
};

function serviceStep(businessId: BusinessId, [action, destination]: RouteStop): BusinessStep {
  const place = DESTINATIONS[destination];
  const returnBay = action === 'return' ? BUSINESS_PROPERTIES.find(property => property.id === businessId)?.bay : undefined;
  const patient = businessId === 'medical';
  const labels: Record<BusinessStepAction, string> = {
    pickup: `Pick up ${patient ? 'patient' : 'passenger'} at`,
    dropoff: `Drop off ${patient ? 'patient' : 'passenger'} at`,
    load: 'Load goods at', deliver: 'Deliver goods to', inspect: 'Inspect vehicle at',
    repair: 'Repair vehicle at', return: 'Park in the company bay at',
  };
  const messages: Record<BusinessStepAction, string> = {
    pickup: patient
      ? `The transport booking is ready at ${place.name}. Stop for a calm handover.`
      : `The customer is waiting at ${place.name}. Stop close and let them board.`,
    dropoff: patient
      ? `Take the patient to ${place.name}. Keep the ride comfortable and stop for handover.`
      : `${place.name} is the destination. Pull up gently for the passenger.`,
    load: `The prepared load is at ${place.name}. Park close and collect it on foot.`,
    deliver: `Hand over the load at ${place.name}. Park close and finish the delivery on foot.`,
    inspect: `The customer vehicle is at ${place.name}. Park the service pickup nearby and inspect it on foot.`,
    repair: `Stay beside the customer vehicle at ${place.name} to finish the repair.`,
    return: `Bring the company vehicle back to ${place.name}. We will close the job together.`,
  };
  const repair = action === 'inspect' || action === 'repair';
  return {
    position: { ...(returnBay ?? place.position) }, label: `${labels[action]} ${place.name}`,
    action, onFoot: action === 'load' || action === 'deliver' || repair,
    holdSeconds: HOLD_SECONDS[action], message: messages[action],
    ...(repair ? {
      customerModelId: destination === 'Freight' || destination === 'Shipyard' ? 'union-panel' : 'mica-lx',
      customerHeading: Math.PI,
    } : {}),
  };
}

function mission(businessId: BusinessId, detail: Omit<BusinessMission, 'steps'>, route: readonly RouteStop[]): BusinessMission {
  const narrative = BUSINESS_STORIES[detail.id];
  return {
    ...detail,
    briefing: narrative?.briefing ?? detail.briefing,
    completion: narrative?.completion ?? detail.completion,
    steps: route.map((stop, index) => {
      const step = { ...serviceStep(businessId, stop), ...narrative?.steps[index] };
      return step.action === 'return' ? { ...step, message: `Park in the marked company bay. ${step.message}` } : step;
    }),
  };
}

/** Exact chapter routes and service targets were planned in docs/41-owned-businesses.md. */
const TAXI_CHAPTERS: readonly BusinessMission[] = [
  mission("taxi", {
    id: "taxi-1", title: "Meter Running",
    briefing: "Two regulars are giving us another chance.",
    completion: "Both fares asked for our number. Open shifts are on the board.",
    payout: 220, bonus: 60, parSeconds: 300, cleanDamage: 24,
  }, [
    ["pickup", "Ferry"],
    ["dropoff", "Market"],
    ["pickup", "Sutter"],
    ["dropoff", "Diner"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-2", title: "The Regulars",
    briefing: "A dock worker, shopper and clerk need reliable rides.",
    completion: "Three repeat bookings. The yard is earning its name back.",
    payout: 280, bonus: 75, parSeconds: 360, cleanDamage: 22,
  }, [
    ["pickup", "Sutter"],
    ["dropoff", "Freight"],
    ["pickup", "Market"],
    ["dropoff", "Gardens"],
    ["pickup", "Civic"],
    ["dropoff", "Diner"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-3", title: "The Scenic Route",
    briefing: "Let a visitor stretch their legs at the memorial and gardens before the theater.",
    completion: "The ferry desk recommends us. Sightseeing bookings and income begin.",
    payout: 340, bonus: 90, parSeconds: 390, cleanDamage: 20,
  }, [
    ["pickup", "Ferry"],
    ["dropoff", "Memorial"],
    ["pickup", "Memorial"],
    ["dropoff", "Gardens"],
    ["pickup", "Gardens"],
    ["dropoff", "Palace"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-4", title: "Shift Change",
    briefing: "The bus missed three shift changes. Their workers need us.",
    completion: "The late shift has a dependable ride. Employers want regular pickups.",
    payout: 400, bonus: 100, parSeconds: 420, cleanDamage: 18,
  }, [
    ["pickup", "Hospital"],
    ["dropoff", "Sutter"],
    ["pickup", "Shipyard"],
    ["dropoff", "Market"],
    ["pickup", "Arcade"],
    ["dropoff", "Civic"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-5", title: "Back in Business",
    briefing: "Our contract trial combines a visitor, neighbor returning home and theater staff.",
    completion: "Contracts signed. Cross Town has full income and steady work.",
    payout: 500, bonus: 125, parSeconds: 450, cleanDamage: 18,
  }, [
    ["pickup", "Ferry"],
    ["dropoff", "Crown"],
    ["pickup", "Hospital"],
    ["dropoff", "Gardens"],
    ["pickup", "Palace"],
    ["dropoff", "Lantern"],
    ["return", "Taxi"],
  ]),
];

const TAXI_SHIFTS: readonly BusinessMission[] = [
  mission("taxi", {
    id: "taxi-repeat-1", title: "Neighborhood Fares",
    briefing: "Shopping bags and a neighbor outside the clinic.",
    completion: "Local round complete.",
    payout: 180, bonus: 45, parSeconds: 280, cleanDamage: 22,
  }, [
    ["pickup", "Market"],
    ["dropoff", "Sutter"],
    ["pickup", "Clinic"],
    ["dropoff", "Diner"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-repeat-2", title: "Night Connections",
    briefing: "The late crowd needs connections across town.",
    completion: "Everyone made their connection.",
    payout: 220, bonus: 55, parSeconds: 340, cleanDamage: 20,
  }, [
    ["pickup", "Arcade"],
    ["dropoff", "Lantern"],
    ["pickup", "Palace"],
    ["dropoff", "Ferry"],
    ["return", "Taxi"],
  ]),
  mission("taxi", {
    id: "taxi-repeat-3", title: "Commuter Circuit",
    briefing: "Three commuters on different shifts.",
    completion: "Tomorrow's bookings are coming in.",
    payout: 260, bonus: 65, parSeconds: 390, cleanDamage: 20,
  }, [
    ["pickup", "Sutter"],
    ["dropoff", "Freight"],
    ["pickup", "Civic"],
    ["dropoff", "Shipyard"],
    ["pickup", "Radio"],
    ["dropoff", "Gardens"],
    ["return", "Taxi"],
  ]),
];

const MEDICAL_CHAPTERS: readonly BusinessMission[] = [
  mission("medical", {
    id: "medical-1", title: "Keeping the Lights On",
    briefing: "Your investment keeps our independent dispatch yard open. Collect supplies and cover a transfer.",
    completion: "Supplies on shelves, transfer complete. Open shifts available.",
    payout: 270, bonus: 60, parSeconds: 310, cleanDamage: 20,
  }, [
    ["load", "Clinic"],
    ["deliver", "Medical"],
    ["pickup", "Sutter"],
    ["dropoff", "Hospital"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-2", title: "Gentle Hands",
    briefing: "One appointment and one trip home after discharge. Comfort comes first.",
    completion: "The clinic put us back on its transport list.",
    payout: 330, bonus: 75, parSeconds: 340, cleanDamage: 16,
  }, [
    ["pickup", "Sutter"],
    ["dropoff", "Clinic"],
    ["pickup", "Hospital"],
    ["dropoff", "Gardens"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-3", title: "Two Calls Holding",
    briefing: "Two stable patients need transport. Take each to hospital, then restock.",
    completion: "Both calls covered. Contract income begins.",
    payout: 390, bonus: 90, parSeconds: 420, cleanDamage: 16,
  }, [
    ["pickup", "Shipyard"],
    ["dropoff", "Hospital"],
    ["pickup", "Gardens"],
    ["dropoff", "Hospital"],
    ["load", "Clinic"],
    ["deliver", "Medical"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-4", title: "Covering the Event",
    briefing: "Deliver the event kit, collect its waiting patient and bring replacement supplies home.",
    completion: "The event staff wants Beacon back.",
    payout: 450, bonus: 100, parSeconds: 410, cleanDamage: 14,
  }, [
    ["load", "Clinic"],
    ["deliver", "Palace"],
    ["pickup", "Palace"],
    ["dropoff", "Hospital"],
    ["load", "Hospital"],
    ["deliver", "Medical"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-5", title: "Contract Renewed",
    briefing: "Our review includes supplies and three scheduled transfers. Let careful work make our case.",
    completion: "Our independent hospital agreement is renewed. Full income begins.",
    payout: 550, bonus: 125, parSeconds: 480, cleanDamage: 14,
  }, [
    ["load", "Clinic"],
    ["deliver", "Hospital"],
    ["pickup", "Sutter"],
    ["dropoff", "Hospital"],
    ["pickup", "Hospital"],
    ["dropoff", "Gardens"],
    ["pickup", "Palace"],
    ["dropoff", "Hospital"],
  ]),
];

const MEDICAL_SHIFTS: readonly BusinessMission[] = [
  mission("medical", {
    id: "medical-repeat-1", title: "Appointment Round",
    briefing: "Two scheduled appointments; calm journeys.",
    completion: "Appointment round complete.",
    payout: 230, bonus: 55, parSeconds: 330, cleanDamage: 16,
  }, [
    ["pickup", "Sutter"],
    ["dropoff", "Clinic"],
    ["pickup", "Gardens"],
    ["dropoff", "Hospital"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-repeat-2", title: "Supply Cover",
    briefing: "Move prepared supplies between clinic, hospital and our yard.",
    completion: "Supplies delivered, yard restocked.",
    payout: 210, bonus: 50, parSeconds: 270, cleanDamage: 18,
  }, [
    ["load", "Clinic"],
    ["deliver", "Hospital"],
    ["load", "Hospital"],
    ["deliver", "Medical"],
    ["return", "Medical"],
  ]),
  mission("medical", {
    id: "medical-repeat-3", title: "Evening Transfers",
    briefing: "Three stable transfers, one at a time.",
    completion: "The crew can hand over a clear board.",
    payout: 300, bonus: 70, parSeconds: 440, cleanDamage: 14,
  }, [
    ["pickup", "Shipyard"],
    ["dropoff", "Hospital"],
    ["pickup", "Palace"],
    ["dropoff", "Clinic"],
    ["pickup", "Hospital"],
    ["dropoff", "Sutter"],
    ["return", "Medical"],
  ]),
];

const RECOVERY_CHAPTERS: readonly BusinessMission[] = [
  mission("recovery", {
    id: "recovery-1", title: "Open Shutters",
    briefing: "Collect parts, inspect the stranded market car and repair it on foot.",
    completion: "Driver moving, shelves stocked. Open callouts available.",
    payout: 245, bonus: 60, parSeconds: 290, cleanDamage: 26,
  }, [
    ["load", "Union"],
    ["inspect", "Market"],
    ["repair", "Market"],
    ["deliver", "Recovery"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-2", title: "Dead Batteries",
    briefing: "Inspect and repair three cars that will not start.",
    completion: "Three drivers back on the road. Word is getting around.",
    payout: 305, bonus: 75, parSeconds: 390, cleanDamage: 24,
  }, [
    ["inspect", "Sutter"],
    ["repair", "Sutter"],
    ["inspect", "Ferry"],
    ["repair", "Ferry"],
    ["inspect", "Arcade"],
    ["repair", "Arcade"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-3", title: "The Right Parts",
    briefing: "Collect both replacement kits before servicing two fleet vehicles.",
    completion: "Two finished repairs. Our maintenance account starts paying.",
    payout: 365, bonus: 90, parSeconds: 410, cleanDamage: 24,
  }, [
    ["load", "Scrapworks"],
    ["load", "Union"],
    ["inspect", "Shipyard"],
    ["repair", "Shipyard"],
    ["inspect", "Freight"],
    ["repair", "Freight"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-4", title: "Fleet Day",
    briefing: "Load the kit and cover three fleet customers.",
    completion: "The manager wants us on the regular rota.",
    payout: 425, bonus: 100, parSeconds: 430, cleanDamage: 22,
  }, [
    ["load", "Union"],
    ["inspect", "Freight"],
    ["repair", "Freight"],
    ["inspect", "Shipyard"],
    ["repair", "Shipyard"],
    ["inspect", "Civic"],
    ["repair", "Civic"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-5", title: "Back on the Road",
    briefing: "A private car, market vehicle and freight van form our final contract trial.",
    completion: "Maintenance contract signed. Full income begins.",
    payout: 525, bonus: 125, parSeconds: 480, cleanDamage: 22,
  }, [
    ["load", "Union"],
    ["inspect", "Gardens"],
    ["repair", "Gardens"],
    ["inspect", "Lantern"],
    ["repair", "Lantern"],
    ["inspect", "Freight"],
    ["repair", "Freight"],
    ["return", "Recovery"],
  ]),
];

const RECOVERY_SHIFTS: readonly BusinessMission[] = [
  mission("recovery", {
    id: "recovery-repeat-1", title: "Local Callouts",
    briefing: "Two local breakdowns need proper repairs.",
    completion: "Both customers are back on the road.",
    payout: 205, bonus: 50, parSeconds: 290, cleanDamage: 24,
  }, [
    ["inspect", "Market"],
    ["repair", "Market"],
    ["inspect", "Sutter"],
    ["repair", "Sutter"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-repeat-2", title: "Dockside Maintenance",
    briefing: "Service kits for shipyard and freight vehicles.",
    completion: "The next shift has working vehicles.",
    payout: 245, bonus: 60, parSeconds: 340, cleanDamage: 24,
  }, [
    ["load", "Union"],
    ["inspect", "Shipyard"],
    ["repair", "Shipyard"],
    ["inspect", "Freight"],
    ["repair", "Freight"],
    ["return", "Recovery"],
  ]),
  mission("recovery", {
    id: "recovery-repeat-3", title: "Across the Bay",
    briefing: "Three calls across the city; finish them all.",
    completion: "Nobody was left waiting for another truck.",
    payout: 285, bonus: 70, parSeconds: 450, cleanDamage: 22,
  }, [
    ["inspect", "Ferry"],
    ["repair", "Ferry"],
    ["inspect", "Gardens"],
    ["repair", "Gardens"],
    ["inspect", "Lantern"],
    ["repair", "Lantern"],
    ["return", "Recovery"],
  ]),
];

const COURIER_CHAPTERS: readonly BusinessMission[] = [
  mission("courier", {
    id: "courier-1", title: "Return to Sender",
    briefing: "Two deliveries and a corrected-address parcel for Civic Hall.",
    completion: "Returns pile smaller. Open shifts available.",
    payout: 200, bonus: 60, parSeconds: 310, cleanDamage: 24,
  }, [
    ["load", "Courier"],
    ["deliver", "Market"],
    ["deliver", "Sutter"],
    ["load", "Sutter"],
    ["deliver", "Civic"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-2", title: "Handle with Care",
    briefing: "Fragile workshop pieces; bring the radio station's empty crates home.",
    completion: "Shipments arrived, crates returned.",
    payout: 260, bonus: 75, parSeconds: 370, cleanDamage: 16,
  }, [
    ["load", "Union"],
    ["deliver", "Gardens"],
    ["deliver", "Palace"],
    ["deliver", "Radio"],
    ["load", "Radio"],
    ["deliver", "Courier"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-3", title: "The Lunch Run",
    briefing: "Collect two orders before serving three workplaces.",
    completion: "Workplaces want weekly routes. Commercial income begins.",
    payout: 320, bonus: 90, parSeconds: 390, cleanDamage: 22,
  }, [
    ["load", "Diner"],
    ["load", "Market"],
    ["deliver", "Shipyard"],
    ["deliver", "Freight"],
    ["deliver", "Radio"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-4", title: "A Full Manifest",
    briefing: "Four deliveries plus arcade equipment returning through Freight.",
    completion: "Every signature accounted for. Customers trust us with more.",
    payout: 380, bonus: 100, parSeconds: 440, cleanDamage: 20,
  }, [
    ["load", "Courier"],
    ["deliver", "Clinic"],
    ["deliver", "Archive"],
    ["deliver", "Title"],
    ["deliver", "Arcade"],
    ["load", "Arcade"],
    ["deliver", "Freight"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-5", title: "Signed and Delivered",
    briefing: "Priority supplies, two shop orders and the contract packet.",
    completion: "Commercial agreement signed. Full income begins.",
    payout: 480, bonus: 125, parSeconds: 480, cleanDamage: 18,
  }, [
    ["load", "Freight"],
    ["deliver", "Hospital"],
    ["deliver", "Civic"],
    ["load", "Market"],
    ["deliver", "Lantern"],
    ["deliver", "Palace"],
    ["deliver", "Crown"],
    ["return", "Courier"],
  ]),
];

const COURIER_SHIFTS: readonly BusinessMission[] = [
  mission("courier", {
    id: "courier-repeat-1", title: "Local Deliveries",
    briefing: "Load three local parcels and deliver on foot.",
    completion: "Local deliveries signed for.",
    payout: 160, bonus: 45, parSeconds: 290, cleanDamage: 24,
  }, [
    ["load", "Courier"],
    ["deliver", "Market"],
    ["deliver", "Sutter"],
    ["deliver", "Diner"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-repeat-2", title: "Careful Cargo",
    briefing: "Three fragile consignments; take the safe route.",
    completion: "Customers noticed the condition of their goods.",
    payout: 200, bonus: 55, parSeconds: 350, cleanDamage: 16,
  }, [
    ["load", "Union"],
    ["deliver", "Radio"],
    ["deliver", "Palace"],
    ["deliver", "Gardens"],
    ["return", "Courier"],
  ]),
  mission("courier", {
    id: "courier-repeat-3", title: "Return Route",
    briefing: "One outbound parcel, two return collections.",
    completion: "Nothing left riding around in the van.",
    payout: 240, bonus: 65, parSeconds: 400, cleanDamage: 20,
  }, [
    ["load", "Courier"],
    ["deliver", "Clinic"],
    ["load", "Archive"],
    ["deliver", "Freight"],
    ["load", "Shipyard"],
    ["deliver", "Courier"],
    ["return", "Courier"],
  ]),
];

const CHAPTERS: Record<BusinessId, readonly BusinessMission[]> = {
  taxi: TAXI_CHAPTERS, medical: MEDICAL_CHAPTERS, recovery: RECOVERY_CHAPTERS, courier: COURIER_CHAPTERS,
};
const SHIFTS: Record<BusinessId, readonly BusinessMission[]> = {
  taxi: TAXI_SHIFTS, medical: MEDICAL_SHIFTS, recovery: RECOVERY_SHIFTS, courier: COURIER_SHIFTS,
};

export const BUSINESSES: readonly BusinessDefinition[] = BUSINESS_PROPERTIES.map(property => ({
  ...property, missions: CHAPTERS[property.id], repeatable: SHIFTS[property.id],
}));

export function businessDefinition(id: string): BusinessDefinition | undefined {
  return BUSINESSES.find(business => business.id === id);
}

export function businessMission(businessId: string, missionId: string): BusinessMission | undefined {
  const business = businessDefinition(businessId);
  return business?.missions.find(candidate => candidate.id === missionId)
    ?? business?.repeatable.find(candidate => candidate.id === missionId);
}
