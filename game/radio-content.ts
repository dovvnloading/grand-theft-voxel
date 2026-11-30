export const RADIO_STATIONS = [
  {
    id: 'blue-hour', frequency: '90.5', band: 'FM', name: 'Blue Hour', format: 'Jazz, soul & trip-hop', color: '#a8c7de',
    description: 'Late records and dedications for the crews still working the waterfront.',
    tracks: [
      ['mus-bh-01', "Last Cup at Mercer's"], ['mus-bh-02', 'Your Change on the Counter'],
      ['mus-bh-03', 'Lights in the Slip'], ['mus-bh-04', 'Sutter Court, Last Light'], ['mus-bh-05', 'Low Tide on the Meter'],
    ],
    spot: { id: 'vo-bh-01', district: 'breakwater', text: 'If Mercer’s coffee pot has your name on it, this one’s for you. Blue Hour, ninety point five.' },
  },
  {
    id: 'saint-fm', frequency: '96.6', band: 'FM', name: 'Saint FM', format: 'House & two-step', color: '#e5a4c6',
    description: 'Piano cuts, quick-mix garage and news from the curb under the Palace marquee.',
    tracks: [
      ['mus-sf-01', 'Marquee Rain'], ['mus-sf-02', 'Violet Awning'], ['mus-sf-03', 'One More at the Coat Check'],
      ['mus-sf-04', 'After the Last Picture'], ['mus-sf-05', 'Meter Running'],
    ],
    spot: { id: 'vo-sf-01', district: 'blackglass', text: 'Mind the puddle under the Palace marquee. It’s got better lighting than the dance floor. Saint FM, ninety-six point six.' },
  },
  {
    id: 'iron-radio', frequency: '102.3', band: 'FM', name: 'Iron Radio', format: 'Industrial, post-punk & garage', color: '#e4ae75',
    description: 'Dry drums, bass through a battered cabinet and notes from the Switchyard shop floor.',
    tracks: [
      ['mus-ir-01', 'Shift Whistle'], ['mus-ir-02', 'Weighbridge'], ['mus-ir-03', 'Not on the Timecard'],
      ['mus-ir-04', 'East Quay Backlash'], ['mus-ir-05', 'Cold Roll'],
    ],
    spot: { id: 'vo-ir-01', district: 'switchyard', text: 'To whoever borrowed Union Garage’s ten-millimeter again. You know where it goes. Iron Radio, one-oh-two point three.' },
  },
  {
    id: 'wvb-civic', frequency: '740', band: 'AM', name: 'WVB Civic', format: 'Service announcements & library music', color: '#97bdae',
    description: 'Road notices, ferry reminders and compact instrumentals from the civic desk.',
    tracks: [
      ['mus-wc-01', 'Roads and Bridges'], ['mus-wc-02', 'Under Glass'],
      ['mus-wc-03', 'Carbon Copy'], ['mus-wc-04', 'Public Stairwell'],
    ],
    spot: { id: 'vo-wc-01', district: 'municipal-core', text: 'WVB Civic, seven-forty AM. South Ferry schedules are posted under glass. Please leave the turn lane clear.' },
  },
  {
    id: 'dead-air', frequency: '88.1', band: 'FM', name: 'Dead Air', format: 'Basement dub & breakbeats', color: '#b0b397',
    description: 'A low-power independent frequency with locally pressed instrumentals and room for callers.',
    tracks: [
      ['mus-da-01', 'Test Press at Sutter'], ['mus-da-02', 'Return Receipt'], ['mus-da-03', 'Payphone B-Side'],
      ['mus-da-04', 'Secondhand Transmitter'], ['mus-da-05', 'All Lines Engaged'],
    ],
    spot: { id: 'vo-da-01', district: 'low-ward', text: 'Dead Air, eighty-eight point one. If the lights are on at Sutter Court, somebody’s still up.' },
  },
] as const;

export type RadioStation = (typeof RADIO_STATIONS)[number];
export type RadioStationId = RadioStation['id'];

export function stationById(value: unknown): RadioStation | undefined {
  return RADIO_STATIONS.find(station => station.id === value);
}

export function availableStations(freeRoam: boolean): readonly RadioStation[] {
  return freeRoam ? RADIO_STATIONS : RADIO_STATIONS.slice(0, 4);
}
