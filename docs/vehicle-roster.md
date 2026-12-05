# Complete vehicle roster

**LOW WATER | Catalogue reference | [Architecture and placement API](24-vehicle-expansion.md) | [Regional placement and machinery](40-regional-vehicles.md)**

This reference is generated from `game/vehicle-catalog.ts`. Authored data lives in `game/vehicle-roster.ts`, `game/regional-vehicle-roster.ts` and `game/farm-vehicle-roster.ts`. The TypeScript catalogue is the source of truth; update this reference when the roster changes.

The fleet contains **189 models**, **105 models in the original ambient pools**, **10 regional models**, **74 reserved models**, **30 body families**, and **21 categories**. Of the original ambient fleet, 101 models can appear in ordinary parking.

## Reading the tables

- **Category** is the section heading. **Body** is the procedural renderer family; models within a family also vary in dimensions, tuning, trim, equipment, and paint.
- **Ambient** records eligibility, not guaranteed placement or equal frequency. Original traffic/parking weights and district multipliers determine the general civilian mix. Regional models require an explicit permitted zone and are excluded from unscoped traffic and parking requests.
- **Regional** entries name the permitted zones. Their exact weights, moving duties and authored parking are mapped in the [regional-vehicle record](40-regional-vehicles.md); eligibility alone does not place a vehicle.
- **Top speed** shows the simulation limit in metres per second and its conversion to kilometres per hour (× 3.6). These are arcade handling values, not real-world specifications.
- **Seats** includes the driver. One-seat models cannot carry the companion or accept taxi fares.
- **Mission/event tags** are exact permissions for explicit authored placement. They do not assert that a mission or event with that name is implemented.
- **Response** records the emergency service and inclusive tier range. Only `police` tiers 1–2 are connected to current routine pursuit; the other services and tiers remain available to explicit scenario authoring.

Special vehicles are drivable, rendered, and saveable when obtained. Equipment on the original specialist fleet does not by itself add tank weapons, towing/lifting mechanics, new stories, or autonomous fire/EMS dispatch. The Threshing King has a specific working front-header interaction with pedestrians during occupied forward travel, with separate animated reel and auger assemblies and the existing blood settings. See the regional record for those conditions and limits.

Traffic-only models in the original ambient pool: Quay Fuel Tanker (`quay-fuel`); Vesper Citybus (`vesper-citybus`); Crosstown Bus (`crosstown-bus`); Municipal Refuse (`municipal-refuse`).

## Category totals

| Category | Models | Original ambient | Regional | Reserved |
| --- | ---: | ---: | ---: | ---: |
| Compact | 10 | 10 | 0 | 0 |
| Sedan | 13 | 12 | 1 | 0 |
| Estate | 9 | 8 | 1 | 0 |
| Coupe | 12 | 12 | 0 | 0 |
| Sports | 13 | 10 | 3 | 0 |
| Offroad | 8 | 8 | 0 | 0 |
| Pickup | 10 | 9 | 1 | 0 |
| Van | 12 | 12 | 0 | 0 |
| Motorcycle | 8 | 8 | 0 | 0 |
| Taxi | 3 | 3 | 0 | 0 |
| Commercial | 8 | 7 | 1 | 0 |
| Transit | 5 | 4 | 0 | 1 |
| Utility | 11 | 2 | 3 | 6 |
| Police | 8 | 0 | 0 | 8 |
| Fire | 5 | 0 | 0 | 5 |
| Medical | 4 | 0 | 0 | 4 |
| Rescue | 3 | 0 | 0 | 3 |
| Tactical | 8 | 0 | 0 | 8 |
| Military | 8 | 0 | 0 | 8 |
| Mission | 15 | 0 | 0 | 15 |
| Event | 16 | 0 | 0 | 16 |
| **Total** | **189** | **105** | **10** | **74** |

## Compact — 10 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `aster-hatch` | Aster Hatch | `hatchback` | Traffic + parking | 29 / 104.4 | 4 | `recovery` | — | — |
| `aster-city` | Aster City | `hatchback` | Traffic + parking | 26 / 93.6 | 4 | `recovery` | — | — |
| `finch-120` | Finch 120 | `hatchback` | Traffic + parking | 27 / 97.2 | 4 | `recovery` | — | — |
| `lark-runabout` | Lark Runabout | `hatchback` | Traffic + parking | 25 / 90.0 | 4 | `recovery` | — | — |
| `mica-lx` | Mica LX | `hatchback` | Traffic + parking | 31 / 111.6 | 4 | `recovery` | — | — |
| `orbit-five` | Orbit Five | `hatchback` | Traffic + parking | 28 / 100.8 | 5 | `recovery` | — | — |
| `pebble-mini` | Pebble Mini | `hatchback` | Traffic + parking | 24 / 86.4 | 4 | `recovery` | — | — |
| `brio-club` | Brio Club | `hatchback` | Traffic + parking | 32 / 115.2 | 4 | `recovery` | — | — |
| `comet-si` | Comet Si | `hatchback` | Traffic + parking | 34 / 122.4 | 4 | `recovery` | — | — |
| `knot-deluxe` | Knot Deluxe | `hatchback` | Traffic + parking | 27 / 97.2 | 4 | `recovery` | — | — |

## Sedan — 13 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `crown-regent` | Crown Regent | `sedan` | Traffic + parking | 34 / 122.4 | 4 | `recovery` | — | — |
| `crown-envoy` | Crown Envoy | `sedan` | Traffic + parking | 33 / 118.8 | 4 | `recovery` | — | — |
| `crown-sovereign` | Crown Sovereign | `sedan` | Traffic + parking | 37 / 133.2 | 4 | `recovery` | — | — |
| `harbor-diplomat` | Harbor Diplomat | `sedan` | Traffic + parking | 31 / 111.6 | 4 | `recovery` | — | — |
| `marlow-four` | Marlow Four | `sedan` | Traffic + parking | 30 / 108.0 | 4 | `recovery` | — | — |
| `vesper-fleetline` | Vesper Fleetline | `sedan` | Traffic + parking | 32 / 115.2 | 4 | `recovery` | — | — |
| `sterling-sable` | Sterling Sable | `sedan` | Traffic + parking | 38 / 136.8 | 4 | `recovery` | — | — |
| `alder-executive` | Alder Executive | `sedan` | Traffic + parking | 36 / 129.6 | 4 | `recovery` | — | — |
| `meridian-240` | Meridian 240 | `sedan` | Traffic + parking | 33 / 118.8 | 4 | `recovery` | — | — |
| `roan-classic` | Roan Classic | `sedan` | Traffic + parking | 28 / 100.8 | 4 | `recovery` | — | — |
| `fable-s` | Fable S | `sedan` | Traffic + parking | 35 / 126.0 | 4 | `recovery` | — | — |
| `senator-v8` | Senator V8 | `sedan` | Traffic + parking | 39 / 140.4 | 4 | `recovery` | — | — |
| `sterling-regency` | Sterling Regency | `sedan` | **Regional** · Crown Hill | 41 / 147.6 | 4 | — | `regional-traffic` | — |

## Estate — 9 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `aster-estate` | Aster Estate | `wagon` | Traffic + parking | 29 / 104.4 | 5 | `recovery` | — | — |
| `harbor-longroof` | Harbor Longroof | `wagon` | Traffic + parking | 30 / 108.0 | 5 | `recovery` | — | — |
| `meridian-touring` | Meridian Touring | `wagon` | Traffic + parking | 34 / 122.4 | 5 | `recovery` | — | — |
| `roan-family` | Roan Family | `wagon` | Traffic + parking | 27 / 97.2 | 6 | `recovery` | — | — |
| `alder-country` | Alder Country | `wagon` | Traffic + parking | 33 / 118.8 | 5 | `recovery` | — | — |
| `union-traveller` | Union Traveller | `wagon` | Traffic + parking | 28 / 100.8 | 5 | `recovery` | — | — |
| `fable-trek` | Fable Trek | `wagon` | Traffic + parking | 35 / 126.0 | 5 | `recovery` | — | — |
| `crown-wagon` | Crown Wagon | `wagon` | Traffic + parking | 32 / 115.2 | 6 | `recovery` | — | — |
| `meridian-avenue` | Meridian Avenue | `wagon` | **Regional** · Municipal Core | 37 / 133.2 | 5 | — | `regional-traffic` | — |

## Coupe — 12 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vandal-gt` | Vandal GT | `coupe` | Traffic + parking | 40 / 144.0 | 2 | `recovery` | — | — |
| `vandal-sport` | Vandal Sport | `coupe` | Traffic + parking | 37 / 133.2 | 2 | `recovery` | — | — |
| `revere-ss` | Revere SS | `fastback` | Traffic + parking | 41 / 147.6 | 2 | `recovery` | — | — |
| `outlaw-350` | Outlaw 350 | `fastback` | Traffic + parking | 40 / 144.0 | 2 | `recovery` | — | — |
| `cinder-fastback` | Cinder Fastback | `fastback` | Traffic + parking | 38 / 136.8 | 2 | `recovery` | — | — |
| `sabre-six` | Sabre Six | `coupe` | Traffic + parking | 35 / 126.0 | 2 | `recovery` | — | — |
| `meridian-gt` | Meridian GT | `coupe` | Traffic + parking | 39 / 140.4 | 2 | `recovery` | — | — |
| `marlow-coupe` | Marlow Coupe | `coupe` | Traffic + parking | 33 / 118.8 | 2 | `recovery` | — | — |
| `roan-hardtop` | Roan Hardtop | `fastback` | Traffic + parking | 34 / 122.4 | 2 | `recovery` | — | — |
| `bandit-rt` | Bandit RT | `fastback` | Traffic + parking | 42 / 151.2 | 2 | `recovery` | — | — |
| `nova-club` | Nova Club | `coupe` | Traffic + parking | 36 / 129.6 | 2 | `recovery` | — | — |
| `copperhead` | Copperhead | `fastback` | Traffic + parking | 39 / 140.4 | 2 | `recovery` | — | — |

## Sports — 13 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `kestrel-rs` | Kestrel RS | `coupe` | Traffic + parking | 44 / 158.4 | 2 | `recovery` | — | — |
| `falcon-turbo` | Falcon Turbo | `coupe` | Traffic + parking | 46 / 165.6 | 2 | `recovery` | — | — |
| `vireo-targa` | Vireo Targa | `convertible` | Traffic + parking | 43 / 154.8 | 2 | `recovery` | — | — |
| `radian-sport` | Radian Sport | `coupe` | Traffic + parking | 45 / 162.0 | 2 | `recovery` | — | — |
| `solstice` | Solstice | `convertible` | Traffic + parking | 41 / 147.6 | 2 | `recovery` | — | — |
| `mariner-spider` | Mariner Spider | `convertible` | Traffic + parking | 39 / 140.4 | 2 | `recovery` | — | — |
| `comet-r` | Comet R | `coupe` | Traffic + parking | 42 / 151.2 | 2 | `recovery` | — | — |
| `zenith-8` | Zenith 8 | `coupe` | Traffic + parking | 48 / 172.8 | 2 | `recovery` | — | — |
| `revere-open` | Revere Open | `convertible` | Traffic + parking | 37 / 133.2 | 2 | `recovery` | — | — |
| `lark-roadster` | Lark Roadster | `convertible` | Traffic + parking | 36 / 129.6 | 2 | `recovery` | — | — |
| `kestrel-gts` | Kestrel GTS | `coupe` | **Regional** · Crown Hill | 49 / 176.4 | 2 | — | `regional-traffic` | — |
| `radian-turbo` | Radian Turbo | `coupe` | **Regional** · Blackglass | 47 / 169.2 | 2 | — | `regional-traffic` | — |
| `mariner-club` | Mariner Club | `convertible` | **Regional** · Blackglass | 44 / 158.4 | 2 | — | `regional-traffic` | — |

## Offroad — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `trailhound` | Trailhound | `suv` | Traffic + parking | 30 / 108.0 | 5 | `recovery` | — | — |
| `ridgeback` | Ridgeback | `suv` | Traffic + parking | 32 / 115.2 | 5 | `recovery` | — | — |
| `summit-xl` | Summit XL | `suv` | Traffic + parking | 33 / 118.8 | 7 | `recovery` | — | — |
| `bramble-4x4` | Bramble 4×4 | `suv` | Traffic + parking | 27 / 97.2 | 5 | `recovery` | — | — |
| `alder-overland` | Alder Overland | `suv` | Traffic + parking | 34 / 122.4 | 5 | `recovery` | — | — |
| `mesa-sport` | Mesa Sport | `suv` | Traffic + parking | 35 / 126.0 | 5 | `recovery` | — | — |
| `grit-scout` | Grit Scout | `suv` | Traffic + parking | 26 / 93.6 | 5 | `recovery` | — | — |
| `northstar` | Northstar | `suv` | Traffic + parking | 31 / 111.6 | 6 | `recovery` | — | — |

## Pickup — 10 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `union-half-ton` | Union Half Ton | `pickup` | Traffic + parking | 29 / 104.4 | 2 | `recovery` | — | — |
| `workhorse` | Workhorse | `pickup` | Traffic + parking | 27 / 97.2 | 2 | `recovery` | — | — |
| `longhorn` | Longhorn | `pickup` | Traffic + parking | 31 / 111.6 | 2 | `recovery` | — | — |
| `mesa-pickup` | Mesa Pickup | `pickup` | Traffic + parking | 32 / 115.2 | 2 | `recovery` | — | — |
| `ridgeback-crew` | Ridgeback Crew | `pickup` | Traffic + parking | 30 / 108.0 | 4 | `recovery` | — | — |
| `bramble-ute` | Bramble Ute | `pickup` | Traffic + parking | 28 / 100.8 | 2 | `recovery` | — | — |
| `sundog` | Sundog | `pickup` | Traffic + parking | 33 / 118.8 | 2 | `recovery` | — | — |
| `ironwood` | Ironwood | `pickup` | Traffic + parking | 26 / 93.6 | 2 | `recovery` | — | — |
| `grid-service` | Grid Service Pickup | `pickup` | Traffic + parking | 27 / 97.2 | 2 | `utility` | — | — |
| `bramble-farmstead` | Bramble Farmstead | `pickup` | **Regional** · Bellwether farms, Bellwether roads | 29 / 104.4 | 2 | — | `regional-traffic` | — |

## Van — 12 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `union-panel` | Union Panel | `van` | Traffic + parking | 25 / 90.0 | 2 | `recovery` | — | — |
| `union-family` | Union Family | `minibus` | Traffic + parking | 27 / 97.2 | 7 | `recovery` | — | — |
| `harbor-shuttle` | Harbor Shuttle | `minibus` | Traffic + parking | 26 / 93.6 | 9 | `recovery` | — | — |
| `alder-voyager` | Alder Voyager | `minibus` | Traffic + parking | 30 / 108.0 | 7 | `recovery` | — | — |
| `roam-camper` | Roam Camper | `van` | Traffic + parking | 24 / 86.4 | 4 | `recovery` | — | — |
| `union-window` | Union Window | `minibus` | Traffic + parking | 25 / 90.0 | 8 | `recovery` | — | — |
| `union-courier` | Union Courier | `van` | Traffic + parking | 28 / 100.8 | 2 | `freight`, `courier`, `recovery` | — | — |
| `parcel-express` | Parcel Express | `van` | Traffic + parking | 29 / 104.4 | 2 | `freight`, `courier`, `recovery` | — | — |
| `dockrunner` | Dockrunner | `van` | Traffic + parking | 24 / 86.4 | 2 | `freight`, `recovery` | — | — |
| `mercer-bakery` | Mercer Bakery Van | `van` | Traffic + parking | 24 / 86.4 | 2 | `freight`, `courier` | — | — |
| `market-florist` | Market Florist | `van` | Traffic + parking | 25 / 90.0 | 2 | `courier` | — | — |
| `waterworks-panel` | Waterworks Panel | `van` | Traffic + parking | 24 / 86.4 | 2 | `utility` | — | — |

## Motorcycle — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `wren-50` | Wren 50 | `scooter` | Traffic + parking | 21 / 75.6 | 1 | `recovery` | — | — |
| `wren-125` | Wren 125 | `scooter` | Traffic + parking | 26 / 93.6 | 1 | `recovery` | — | — |
| `parcel-scooter` | Parcel Scooter | `scooter` | Traffic + parking | 23 / 82.8 | 1 | `recovery` | — | — |
| `sparrow-250` | Sparrow 250 | `motorcycle` | Traffic + parking | 34 / 122.4 | 1 | `recovery` | — | — |
| `nightrider` | Nightrider | `motorcycle` | Traffic + parking | 40 / 144.0 | 1 | `recovery` | — | — |
| `sidewinder` | Sidewinder | `motorcycle` | Traffic + parking | 45 / 162.0 | 1 | `recovery` | — | — |
| `iron-mule` | Iron Mule | `motorcycle` | Traffic + parking | 35 / 126.0 | 1 | `recovery` | — | — |
| `trailfox` | Trailfox | `motorcycle` | Traffic + parking | 33 / 118.8 | 1 | `recovery` | — | — |

## Taxi — 3 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `regent-cab` | Regent Cab | `sedan` | Traffic + parking | 32 / 115.2 | 4 | `taxi`, `recovery` | — | — |
| `fleetline-taxi` | Fleetline Taxi | `sedan` | Traffic + parking | 31 / 111.6 | 4 | `taxi`, `recovery` | — | — |
| `union-maxicab` | Union Maxicab | `minibus` | Traffic + parking | 27 / 97.2 | 12 | `taxi` | — | — |

## Commercial — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `union-refrigerated` | Union Refrigerated | `box-truck` | Traffic + parking | 23 / 82.8 | 2 | `freight`, `cold-chain` | — | — |
| `union-box` | Union Box | `box-truck` | Traffic + parking | 24 / 86.4 | 2 | `freight` | — | — |
| `atlas-mover` | Atlas Mover | `box-truck` | Traffic + parking | 25 / 90.0 | 2 | `freight`, `moving` | — | — |
| `paper-route` | Paper Route Truck | `box-truck` | Traffic + parking | 26 / 93.6 | 2 | `courier`, `freight` | — | — |
| `harbor-flatbed` | Harbor Flatbed | `flatbed` | Traffic + parking | 26 / 93.6 | 2 | `freight`, `construction` | — | — |
| `ironwood-stakeside` | Ironwood Stakeside | `flatbed` | Traffic + parking | 24 / 86.4 | 2 | `freight`, `construction` | — | — |
| `quay-fuel` | Quay Fuel Tanker | `tanker` | Traffic only | 23 / 82.8 | 2 | `fuel-run` | — | — |
| `ironwood-millrunner` | Ironwood Millrunner | `flatbed` | **Regional** · Switchyard | 23 / 82.8 | 2 | — | `regional-traffic` | — |

## Transit — 5 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vesper-citybus` | Vesper Citybus | `bus` | Traffic only | 25 / 90.0 | 28 | `transit` | — | — |
| `crosstown-bus` | Crosstown Bus | `bus` | Traffic only | 24 / 86.4 | 24 | `transit` | — | — |
| `ferry-connector` | Ferry Connector | `minibus` | Traffic + parking | 27 / 97.2 | 12 | `transit`, `escort` | — | — |
| `hotel-shuttle` | Hotel Shuttle | `minibus` | Traffic + parking | 28 / 100.8 | 12 | `transit`, `escort` | — | — |
| `bellwether-school-bus` | Bellwether District Bus | `minibus` | **Reserved** | 23 / 82.8 | 16 | `school-route` | — | — |

## Utility — 11 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `rook-recovery` | Rook Recovery Truck | `tow-truck` | Traffic + parking | 25 / 90.0 | 2 | `recovery-truck` | — | — |
| `municipal-refuse` | Municipal Refuse | `garbage-truck` | Traffic only | 22 / 79.2 | 2 | `sanitation` | — | — |
| `quay-forklift` | Quay Forklift | `forklift` | **Reserved** | 13 / 46.8 | 1 | `dock-work`, `construction` | — | — |
| `warehouse-reach` | Warehouse Reach | `forklift` | **Reserved** | 11 / 39.6 | 1 | `warehouse` | — | — |
| `ironwood-loader` | Ironwood Loader | `loader` | **Reserved** | 16 / 57.6 | 1 | `construction`, `disaster-relief` | — | — |
| `quinn-scrap-loader` | Quinn Scrap Loader | `loader` | **Reserved** | 14 / 50.4 | 1 | `scrapyard` | — | — |
| `fieldhand-tractor` | Fieldhand Tractor | `tractor` | **Reserved** | 17 / 61.2 | 1 | `utility` | `county-fair` | — |
| `municipal-tractor` | Municipal Tractor | `tractor` | **Reserved** | 16 / 57.6 | 1 | `groundskeeping` | — | — |
| `fieldhand-rowcrop` | Fieldhand Rowcrop | `tractor` | **Regional** · Bellwether farms | 15 / 54.0 | 1 | `farm` | `regional-traffic` | — |
| `fieldhand-orchard` | Fieldhand Orchard | `tractor` | **Regional** · Bellwether farms | 17 / 61.2 | 1 | `farm` | `regional-traffic` | — |
| `threshing-king` | Threshing King | `combine` | **Regional** · Bellwether farms | 12 / 43.2 | 1 | `farm` | `regional-traffic` | — |

## Police — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vesper-patrol` | Vesper Patrol | `sedan` | **Reserved** | 32 / 115.2 | 4 | `police-operation` | — | `police` · tiers 1–2 |
| `regent-interceptor` | Regent Interceptor | `sedan` | **Reserved** | 34 / 122.4 | 4 | `police-operation` | — | `police` · tiers 1–2 |
| `fleetline-patrol` | Fleetline Patrol | `sedan` | **Reserved** | 31 / 111.6 | 4 | — | — | `police` · tiers 1–2 |
| `county-cruiser` | County Cruiser | `sedan` | **Reserved** | 33 / 118.8 | 4 | — | — | `police` · tiers 1–2 |
| `harbor-patrol-suv` | Harbor Patrol SUV | `suv` | **Reserved** | 30 / 108.0 | 5 | — | — | `police` · tiers 2–2 |
| `detective-unmarked` | Detective Unmarked | `sedan` | **Reserved** | 34 / 122.4 | 4 | `surveillance` | — | `police` · tiers 2–2 |
| `traffic-motorcycle` | Traffic Motorcycle | `motorcycle` | **Reserved** | 38 / 136.8 | 1 | `motorcade` | `civic-parade` | — |
| `police-transport` | Police Transport Van | `van` | **Reserved** | 27 / 97.2 | 8 | `prisoner-transfer` | — | — |

## Fire — 5 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vesper-pumper` | Vesper Pumper | `fire-engine` | **Reserved** | 29 / 104.4 | 6 | `fire-response` | — | `fire` · tiers 1–5 |
| `vesper-ladder` | Vesper Ladder | `fire-engine` | **Reserved** | 27 / 97.2 | 6 | `fire-response` | — | `fire` · tiers 1–5 |
| `fire-rescue-engine` | Fire Rescue Engine | `fire-engine` | **Reserved** | 30 / 108.0 | 6 | — | — | `fire` · tiers 1–5 |
| `fire-chief` | Fire Chief SUV | `suv` | **Reserved** | 33 / 118.8 | 5 | — | — | `fire` · tiers 1–5 |
| `brush-response` | Brush Response | `pickup` | **Reserved** | 29 / 104.4 | 2 | `disaster-relief` | — | `fire` · tiers 1–5 |

## Medical — 4 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vesper-ambulance` | Vesper Ambulance | `ambulance` | **Reserved** | 32 / 115.2 | 4 | `medical-transfer` | — | `medical` · tiers 1–5 |
| `mercer-paramedic` | Mercer Paramedic | `van` | **Reserved** | 31 / 111.6 | 4 | — | — | `medical` · tiers 1–5 |
| `county-rescue-ambulance` | County Rescue Ambulance | `ambulance` | **Reserved** | 30 / 108.0 | 4 | — | — | `medical` · tiers 1–5 |
| `rapid-medic` | Rapid Medic Estate | `wagon` | **Reserved** | 35 / 126.0 | 5 | — | — | `medical` · tiers 1–5 |

## Rescue — 3 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `harbor-rescue` | Harbor Rescue Truck | `box-truck` | **Reserved** | 28 / 100.8 | 4 | `disaster-relief` | — | `rescue` · tiers 1–5 |
| `flood-responder` | Flood Responder | `suv` | **Reserved** | 29 / 104.4 | 5 | `disaster-relief` | — | `rescue` · tiers 1–5 |
| `heavy-recovery` | Heavy Recovery | `tow-truck` | **Reserved** | 23 / 82.8 | 2 | `heavy-recovery` | — | `rescue` · tiers 1–5 |

## Tactical — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `swat-carrier` | SWAT Carrier | `armored` | **Reserved** | 26 / 93.6 | 8 | `swat-operation` | — | `tactical` · tiers 4–5 |
| `swat-entry-van` | SWAT Entry Van | `van` | **Reserved** | 28 / 100.8 | 8 | `swat-operation` | — | `tactical` · tiers 4–5 |
| `swat-command` | SWAT Command | `box-truck` | **Reserved** | 24 / 86.4 | 6 | `swat-operation` | — | `tactical` · tiers 4–5 |
| `riot-control` | Riot Control Carrier | `armored` | **Reserved** | 24 / 86.4 | 8 | `riot-response` | `civic-lockdown` | `tactical` · tiers 4–5 |
| `riot-water-cannon` | Riot Water Cannon | `tanker` | **Reserved** | 22 / 79.2 | 2 | `riot-response` | — | `tactical` · tiers 4–5 |
| `tactical-rescue` | Tactical Rescue APC | `apc` | **Reserved** | 25 / 90.0 | 8 | `swat-operation`, `hostage-extraction` | — | `tactical` · tiers 4–5 |
| `federal-armored` | Federal Armored Unit | `armored` | **Reserved** | 28 / 100.8 | 8 | `federal-convoy` | — | `tactical` · tiers 4–5 |
| `command-communications` | Command Communications | `box-truck` | **Reserved** | 23 / 82.8 | 6 | `command-post` | — | — |

## Military — 8 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `bastion-tank` | Bastion Tank | `tank` | **Reserved** | 19 / 68.4 | 2 | `military-convoy`, `armored-assault` | `military-exhibition` | `military` · tiers 5–5 |
| `bulwark-tank` | Bulwark Tank | `tank` | **Reserved** | 17 / 61.2 | 2 | `military-convoy`, `armored-assault` | — | `military` · tiers 5–5 |
| `sentinel-apc` | Sentinel APC | `apc` | **Reserved** | 24 / 86.4 | 8 | `military-convoy` | — | `military` · tiers 5–5 |
| `rampart-apc` | Rampart APC | `apc` | **Reserved** | 26 / 93.6 | 8 | `military-convoy` | — | `military` · tiers 5–5 |
| `garrison-transport` | Garrison Transport | `flatbed` | **Reserved** | 25 / 90.0 | 10 | `military-convoy`, `disaster-relief` | — | `military` · tiers 5–5 |
| `recon-scout` | Recon Scout | `suv` | **Reserved** | 32 / 115.2 | 5 | `reconnaissance` | — | `military` · tiers 5–5 |
| `field-ambulance` | Field Ambulance | `ambulance` | **Reserved** | 27 / 97.2 | 4 | `military-medical`, `disaster-relief` | — | — |
| `garrison-fuel` | Garrison Fuel Truck | `tanker` | **Reserved** | 22 / 79.2 | 2 | `military-convoy` | — | — |

## Mission — 15 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `crown-fleet` | Crown Fleet Sedan | `sedan` | **Reserved** | 34 / 122.4 | 4 | `p00` | — | — |
| `tess-hatch` | Tess’s Customer Car | `hatchback` | **Reserved** | 29 / 104.4 | 4 | `m01` | — | — |
| `breakwater-freight` | Breakwater Freight Van | `van` | **Reserved** | 25 / 90.0 | 2 | `m02` | — | — |
| `rival-courier` | Rival Courier | `coupe` | **Reserved** | 40 / 144.0 | 2 | `m02` | — | — |
| `lou-panel` | Lou’s Panel Van | `van` | **Reserved** | 25 / 90.0 | 2 | `m02` | — | — |
| `dispatch-pool-89` | Vesper Dispatch Pool Car | `sedan` | **Reserved** | 29 / 104.4 | 4 | `carbon-copy` | — | — |
| `crown-armored-cash` | Crown Armored Cash Truck | `armored` | **Reserved** | 25 / 90.0 | 3 | `cash-transfer`, `heist` | — | — |
| `crown-limousine` | Crown Limousine | `limousine` | **Reserved** | 32 / 115.2 | 8 | `motorcade`, `vip-escort` | — | — |
| `prison-bus` | County Prison Bus | `bus` | **Reserved** | 23 / 82.8 | 28 | `prisoner-transfer` | — | — |
| `blue-hour-broadcast` | Blue Hour Broadcast Van | `van` | **Reserved** | 26 / 93.6 | 4 | `broadcast`, `surveillance` | — | — |
| `vesper-news` | Vesper News Truck | `box-truck` | **Reserved** | 25 / 90.0 | 4 | `broadcast` | `civic-parade` | — |
| `funeral-coach` | Morrow Funeral Coach | `wagon` | **Reserved** | 28 / 100.8 | 2 | `funeral-procession` | `memorial` | — |
| `union-service-cover` | Union Service Cover | `van` | **Reserved** | 28 / 100.8 | 2 | `infiltration`, `surveillance` | — | — |
| `heavy-hauler` | Heavy Hauler | `flatbed` | **Reserved** | 22 / 79.2 | 2 | `heavy-haul`, `military-convoy` | — | — |
| `intercity-coach` | Intercity Coach | `bus` | **Reserved** | 28 / 100.8 | 40 | `transit-charter` | `festival` | — |

## Event — 16 models

| Model ID | Name | Body | Ambient | Top speed (m/s / km/h) | Seats | Mission tags | Event tags | Response |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| `vandal-circuit` | Vandal Circuit | `coupe` | **Reserved** | 47 / 169.2 | 2 | — | `street-circuit`, `track-day` | — |
| `kestrel-endurance` | Kestrel Endurance | `coupe` | **Reserved** | 49 / 176.4 | 2 | — | `track-day`, `street-circuit` | — |
| `comet-rally` | Comet Rally | `hatchback` | **Reserved** | 38 / 136.8 | 4 | — | `rally` | — |
| `ridgeback-rally` | Ridgeback Rally | `suv` | **Reserved** | 36 / 129.6 | 5 | — | `rally` | — |
| `outlaw-drag` | Outlaw Drag | `fastback` | **Reserved** | 52 / 187.2 | 2 | — | `drag-meet` | — |
| `revere-stock` | Revere Stock Car | `fastback` | **Reserved** | 45 / 162.0 | 2 | — | `stock-race`, `street-circuit` | — |
| `roan-demolition` | Roan Demolition | `sedan` | **Reserved** | 30 / 108.0 | 4 | — | `demolition` | — |
| `ironwood-monster` | Ironwood Monster | `monster` | **Reserved** | 34 / 122.4 | 2 | — | `monster-show` | — |
| `thunderjaw` | Thunderjaw | `monster` | **Reserved** | 36 / 129.6 | 2 | — | `monster-show` | — |
| `dune-skipper` | Dune Skipper | `buggy` | **Reserved** | 35 / 126.0 | 2 | — | `beach-run`, `rally` | — |
| `quarry-buggy` | Quarry Buggy | `buggy` | **Reserved** | 33 / 118.8 | 2 | — | `rally`, `quarry-trial` | — |
| `sidewinder-race` | Sidewinder Race | `motorcycle` | **Reserved** | 49 / 176.4 | 1 | — | `motorcycle-race` | — |
| `heritage-open` | Heritage Open Top | `convertible` | **Reserved** | 32 / 115.2 | 2 | — | `heritage-show`, `civic-parade` | — |
| `festival-float` | Festival Float Truck | `flatbed` | **Reserved** | 15 / 54.0 | 2 | — | `festival`, `civic-parade` | — |
| `ice-cream-van` | Seabreeze Ice Cream | `van` | **Reserved** | 23 / 82.8 | 2 | — | `festival`, `summer-market` | — |
| `track-support` | Track Support Truck | `tow-truck` | **Reserved** | 27 / 97.2 | 2 | — | `track-day`, `street-circuit`, `stock-race` | — |
