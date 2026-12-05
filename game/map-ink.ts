/** Survey inks shared by the atlas, pause map and HUD. Pale stock carries roads and type.
 * Crimson marks routes and attention. Land uses keep separate print values at small scales. */
export const CHART_INK = {
  sea: '#19181d', shelf: ['#201f25', '#27262c', '#302f36'], lane: '#c1bbc5', coast: '#928e98', inland: '#36333d',
  grid: '#dedde3', city: '#555159', county: '#514d54', beyond: '#111115', hedge: '#343137',
  casing: '#27252c', track: '#908b92', street: '#aca8b0', primary: '#e3e1e4', bridge: '#918b96', paint: '#625e68',
  rail: '#c8c4cc', tie: '#302d35', transit: '#e1ccd4', transitCasing: '#27232a', station: '#f2f1f3',
  park: '#3a373f', memorial: '#48444c', garden: '#625d65', tree: '#77727b', beach: '#aaa5a9', timber: '#706a72',
  apron: '#605d65', hull: '#8c8790', pavement: '#77737c', alley: '#66626a', path: '#a09aa3', shore: '#625e65',
  plain: ['#66626b', '#706b72', '#817c85', '#767078'], named: ['#99959e', '#a19ba3', '#b1adb5', '#a8a0a8'],
  yard: '#5b5760', fence: '#938e98', outline: '#302e34',
  label: '#f2f1f3', halo: '#19181d', water: '#d1cfd5', rural: '#dedde3', stop: '#efdee3', band: '#1e1e23', reference: '#d1cfd5',
  route: '#ee6f82', routeEdge: '#401f2a', transfer: '#f0eef0', selected: '#962a44', stock: '#f0eef0', type: '#27252c',
} as const;
