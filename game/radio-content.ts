export const PUBLIC_NUISANCE = [
  ['da-pn-open', 'Public Nuisance'],
  ['da-pn-money-jar', 'The money jar'],
  ['da-pn-pressure', 'Pressure test'],
  ['da-pn-night-desk', 'The night desk'],
  ['da-pn-notices', 'Public notices'],
  ['da-pn-dot-return', "Dot's carbon copy"],
  ['da-pn-receipt-game', 'That will be six dollars'],
  ['da-pn-parking', 'Occupied vehicle'],
  ['da-pn-tow-tape', 'The tow lot tape'],
  ['da-pn-sponsor', 'Dial-A-Debt'],
  ['da-pn-fresh-start', 'Fresh Start'],
  ['da-pn-return-address', 'The return address'],
  ['da-pn-early-termination', 'Early termination'],
  ['da-pn-lost', 'Lost and found'],
  ['da-pn-letterbox', 'Letters after eleven'],
  ['da-pn-culture', 'The Palace after closing'],
  ['da-pn-jo-return', 'Jo calls back'],
  ['da-pn-editorial', 'A note to callers'],
  ['da-pn-adjustment', 'The adjustment'],
  ['da-pn-receipt-read', 'What the receipt says'],
  ['da-pn-training', 'Employee training'],
  ['da-pn-prize-drawer', 'The prize drawer'],
  ['da-pn-quarters', 'Rolls of quarters'],
  ['da-pn-ruth-return', 'Laundromat minutes'],
  ['da-pn-booth-rent', 'The booth rent'],
  ['da-pn-len-return', 'Len on his way in'],
  ['da-pn-open-ledger', 'An open ledger'],
  ['da-pn-last-tide', 'Before the first ferry'],
  ['da-pn-close', 'Red ducks'],
] as const;

export const RADIO_STATIONS = [
  {
    id: 'blue-hour', frequency: '90.5', band: 'FM', name: 'Blue Hour', format: 'Bristol trip-hop', color: '#c9c8ce',
    description: 'Late records and dedications for the crews still working the waterfront.',
    tracks: [
      ['mus-bh-01', 'Counter Slip'], ['mus-bh-02', 'Your Change on the Counter'],
      ['mus-bh-03', 'Lights in the Slip'], ['mus-bh-04', 'Sutter Court, Last Light'], ['mus-bh-05', 'Low Tide on the Meter'],
    ],
    spot: { id: 'vo-bh-01', district: 'breakwater', text: 'If Mercer’s coffee pot has your name on it, this one’s for you. Blue Hour, ninety point five.' },
  },
  {
    id: 'saint-fm', frequency: '96.6', band: 'FM', name: 'Saint FM', format: 'UK speed garage', color: '#e5abb7',
    description: 'White-label club dubs and news from the curb under the Palace marquee.',
    tracks: [
      ['mus-sf-01', 'Coat Check Dub'], ['mus-sf-02', 'Violet Awning'], ['mus-sf-03', 'One More at the Coat Check'],
      ['mus-sf-04', 'After the Last Picture'], ['mus-sf-05', 'Meter Running'],
    ],
    spot: { id: 'vo-sf-01', district: 'blackglass', text: 'Mind the puddle under the Palace marquee. It’s got better lighting than the dance floor. Saint FM, ninety-six point six.' },
  },
  {
    id: 'iron-radio', frequency: '102.3', band: 'FM', name: 'Iron Radio', format: 'Industrial rock', color: '#e3c1c8',
    description: 'Dry drums, bass through a battered cabinet and notes from the Switchyard shop floor.',
    tracks: [
      ['mus-ir-01', 'Punch Clock Teeth'], ['mus-ir-02', 'Weighbridge'], ['mus-ir-03', 'Not on the Timecard'],
      ['mus-ir-04', 'East Quay Backlash'], ['mus-ir-05', 'Cold Roll'],
    ],
    spot: { id: 'vo-ir-01', district: 'switchyard', text: 'To whoever borrowed Union Garage’s ten-millimeter again. You know where it goes. Iron Radio, one-oh-two point three.' },
  },
  {
    id: 'wvb-civic', frequency: '740', band: 'AM', name: 'WVB Civic', format: 'Civic bulletins & acid jazz', color: '#d8d6da',
    description: 'Road notices, ferry reminders and compact instrumentals from the civic desk.',
    tracks: [
      ['mus-wc-01', 'Ferry Desk'], ['mus-wc-02', 'Under Glass'],
      ['mus-wc-03', 'Carbon Copy'], ['mus-wc-04', 'Public Stairwell'], ['mus-wc-05', 'Last Ferry Bulletin'],
    ],
    spot: { id: 'vo-wc-01', district: 'municipal-core', text: 'WVB Civic, seven-forty AM. South Ferry schedules are posted under glass. Please leave the turn lane clear.' },
  },
  {
    id: 'dead-air', frequency: '88.1', band: 'FM', name: 'Dead Air', format: 'Call-in talk & dubplates', color: '#c5c1ce',
    description: 'Night news, mail and the complaint line with Ada and Static. Local jungle between broadcasts.',
    tracks: [
      ['mus-da-01', 'Third Rail Dubplate'], ['mus-da-02', 'Return Receipt'], ['mus-da-03', 'Payphone B-Side'],
      ['mus-da-04', 'Secondhand Transmitter'], ['mus-da-05', 'All Lines Engaged'],
    ],
    spot: { id: 'vo-da-01', district: 'low-ward', text: 'Dead Air, eighty-eight point one. If the lights are on at Sutter Court, somebody’s still up.' },
  },
] as const;

export const REGIONAL_RADIO = [
 { id:'shift-change',frequency:'91.7',band:'FM',name:'Shift Change',format:'Shop-floor rock & soul',color:'#cbaa72',description:'From the old pattern room above Foundry Gate.',tracks:[['mus-ir-02','Weighbridge'],['mus-wc-03','Carbon Copy'],['mus-ir-05','Cold Roll']],spot:{id:'at-the-desk-northbank',district:'northbank',text:'The Shift Canteen at Foundry Gate has a message for the night crew. Bring back one of those green mugs and the coffee is on the house.'}},
 { id:'cut-creek',frequency:'830',band:'AM',name:'Cut Creek AM',format:'County service & late records',color:'#d1b08b',description:'Friday notices from Clay Cut Fire Hall.',tracks:[['mus-wc-02','Under Glass'],['mus-bh-01','Counter Slip'],['mus-wc-04','Public Stairwell']],spot:{id:'at-the-desk-upper',district:'upper',text:'Clay Cut Fire Hall. Fish fry on Friday. Bring a plate. If you need heating oil, leave your number with June at the door.'}},
 { id:'soundings',frequency:'94.1',band:'FM',name:'Soundings',format:'Quay radio & downtempo',color:'#99c3bd',description:'The shore desk at Netmarket Ice.',tracks:[['mus-bh-03','Lights in the Slip'],['mus-da-01','Third Rail Dubplate'],['mus-bh-05','Low Tide on the Meter']],spot:{id:'at-the-desk-saltmere',district:'saltmere',text:'Netmarket Ice opens at four. Use the landward door. The gull on the scale weighs two pounds and he is not for sale.'}},
 { id:'charter-stereo',frequency:'101.1',band:'FM',name:'Charter Stereo',format:'City jazz & after-hours club',color:'#bbadcf',description:'Broadcasting above the Exchange arcade.',tracks:[['mus-wc-01','Ferry Desk'],['mus-sf-03','One More at the Coat Check'],['mus-wc-05','Last Ferry Bulletin']],spot:{id:'at-the-desk-charter',district:'charter',text:'At Founders Market, Manny still puts new soles on old work boots. Under the third railway arch. Knock hard when the train goes over.'}}
] as const;
export const ALL_STATIONS=[...RADIO_STATIONS,...REGIONAL_RADIO] as const;
export type RadioStation = (typeof ALL_STATIONS)[number];
export type RadioStationId = RadioStation['id'];

export function stationById(value: unknown): RadioStation | undefined {
  return ALL_STATIONS.find(station => station.id === value);
}

export function availableStations(freeRoam: boolean, regionalStage=0): readonly RadioStation[] {
  return regionalStage>0?[...(freeRoam?RADIO_STATIONS:RADIO_STATIONS.slice(0,4)),...REGIONAL_RADIO.slice(0,regionalStage)]:freeRoam?RADIO_STATIONS:RADIO_STATIONS.slice(0,4);
}
