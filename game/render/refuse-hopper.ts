/** The truck mesh, load trajectory and packer share one open loading space.
 * Body proportions multiply the actual vehicle dimensions; blade travel and
 * bag clearance are metres. Local +Z is the rear of every road vehicle. */
export const REFUSE_HOPPER = Object.freeze({
  inside: .335, rear: .48, floor: .39, ceiling: .785,
  bladeY: .53, bladeZ: .44, bladeHeight: .13, bladeDepth: .42,
  bladeLift: .29, bladeTravel: .72, bagClearance: .32,
});
