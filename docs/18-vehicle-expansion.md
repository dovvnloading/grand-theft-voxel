# Vehicle roster expansion

## Scope

Expand LOW WATER's drivable fleet with original, period-appropriate vehicles for Vesper Bay. Build on the existing simulation, generated voxel geometry, campaign checkpoints, and city traffic budgets.

The implementation must distinguish vehicles that belong in ordinary traffic from vehicles reserved for authored missions, events, and emergency response. Tanks, riot vehicles, SWAT transports, and other specialist equipment must never leak into random civilian traffic or parking.

## Implementation plan

- Add a typed vehicle catalogue with stable model IDs, handling, dimensions, durability, visual styles, and explicit availability rules.
- Create a substantial range of civilian, commercial, utility, emergency, tactical, military, mission, and event vehicles, with readable voxel silhouettes and distinct driving characteristics.
- Integrate weighted district-aware civilian traffic and parked vehicles while preserving the existing active vehicle budget.
- Expose explicit mission, event, and response selection paths; keep specialist vehicles reserved unless an appropriate gameplay system requests them.
- Preserve existing campaign vehicles, vehicle identity, and older checkpoints.
- Validate catalogue integrity, spawn restrictions, simulation, procedural models, save compatibility, and production builds.

## Progress

This document was committed before implementation so the expansion has a durable review branch and pull request. It will be replaced with the delivered roster, integration notes, and observed validation results as work progresses.
