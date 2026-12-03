# Fleet behavioral measurements — 3 December 2026

Baseline commit: `9014db4aa5092b909421ad1e248a1070a71f6977`.

Command: `npm run vehicles:qa -- --json dist/vehicle-qa-report.json`.

Existing audit outcome: **PASSED**. This document formats the existing audit output; it adds no checks or acceptance assertions.

## Coverage and limits

- 177 road-model cases, 531 frontal/oblique wall impacts, 1416 entry/exit pairs, and 1152 reserved boundary placements completed.
- Six primary city runs covered 64,800 ticks and 410,760 full-body samples. An additional 180-second seed-1998 replay matched its full-state SHA-256 fingerprint.
- 0 audit failures. This result applies to the listed existing simulation audit and does not imply that the repository-wide suite passed.
- Fixed simulation rate: 60 Hz. Forward results follow eight seconds of full throttle; reverse follows three seconds; braking starts from the recorded forward speed. The paired coasting/handbrake runs start at 8 m/s and measure after two seconds; the turning slip comparison measures after one second.
- The isolated driving world contains no roads, so the current simulation applies its off-road grip multiplier. The city runs use the real world, with a stationary player and active civilian AI. These are not a player-driven weather/surface matrix or a frame-rate benchmark.
- Weather affects presentation and sound while retaining the original vehicle traction tuning, as documented in `docs/19-city-visual-qa.md`. Wet/snow grip variation is not a passing criterion in this audit.
- Wall-clock audit duration is 690.844 seconds under concurrent QA work; it must not be interpreted as browser performance.

## Current city results

| Seed | Live civilian vehicles | Travelled over 20 m | Advancing in final minute | Movement + route pass rate | Peak vehicles / cap | Unique live models | Body samples |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 156 | 156 | 156 | 100.0% | 189 / 205 | 106 | 68,040 |
| 42 | 156 | 156 | 156 | 100.0% | 190 / 205 | 106 | 68,400 |
| 1998 | 157 | 157 | 157 | 100.0% | 190 / 205 | 106 | 68,400 |
| 2026 | 156 | 156 | 156 | 100.0% | 190 / 205 | 106 | 68,400 |
| 2147483647 | 158 | 158 | 158 | 100.0% | 191 / 205 | 106 | 68,760 |
| 4294967295 | 158 | 158 | 158 | 100.0% | 191 / 205 | 106 | 68,760 |

Deterministic replay: `03da1a0cef3ea5e5706a582c0d7f92cee0349d555488448b8d98eaa8ea29e037`; matches: `true`.

## All 177 models

Every listed model completed the existing driving and eight-heading entry/exit criteria. Raw values, all wall-impact conditions, and city fingerprints are preserved in `vehicle-qa-2026-12-03.json`.

| Model | Body family | Forward distance at 8 s (m) | Forward speed at 8 s (m/s) | Stop time (s) | Stop distance (m) | Reverse speed at 3 s (m/s) | Coast / handbrake after 2 s (m/s) | Turn slip normal / handbrake after 1 s (m/s) | Exit pairs |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Aster Hatch (`aster-hatch`) | hatchback | 197.175 | 29.000 | 1.050 | 14.485 | 8.000 | 6.371 / 2.165 | 1.017 / 2.948 | 8 |
| Aster City (`aster-city`) | hatchback | 177.422 | 26.000 | 0.950 | 11.774 | 8.000 | 6.371 / 2.165 | 1.022 / 2.951 | 8 |
| Finch 120 (`finch-120`) | hatchback | 184.971 | 27.000 | 0.983 | 12.652 | 8.000 | 6.371 / 2.165 | 0.972 / 2.950 | 8 |
| Lark Runabout (`lark-runabout`) | hatchback | 169.830 | 25.000 | 0.917 | 10.923 | 8.000 | 6.371 / 2.165 | 1.024 / 2.953 | 8 |
| Mica LX (`mica-lx`) | hatchback | 209.219 | 31.000 | 1.117 | 16.418 | 8.000 | 6.371 / 2.165 | 1.036 / 2.945 | 8 |
| Orbit Five (`orbit-five`) | hatchback | 188.982 | 28.000 | 1.017 | 13.556 | 8.000 | 6.371 / 2.165 | 1.019 / 2.949 | 8 |
| Pebble Mini (`pebble-mini`) | hatchback | 163.321 | 24.000 | 0.883 | 10.099 | 8.000 | 6.371 / 2.165 | 0.993 / 2.927 | 8 |
| Brio Club (`brio-club`) | hatchback | 217.951 | 32.000 | 1.150 | 17.419 | 8.000 | 6.371 / 2.165 | 0.984 / 2.944 | 8 |
| Comet Si (`comet-si`) | hatchback | 230.844 | 34.000 | 1.200 | 19.490 | 8.000 | 6.371 / 2.165 | 0.956 / 2.943 | 8 |
| Knot Deluxe (`knot-deluxe`) | hatchback | 182.220 | 27.000 | 0.983 | 12.652 | 8.000 | 6.371 / 2.165 | 1.020 / 2.950 | 8 |
| Crown Regent (`crown-regent`) | sedan | 217.739 | 34.000 | 1.250 | 20.194 | 8.500 | 6.371 / 2.165 | 1.148 / 2.956 | 8 |
| Crown Envoy (`crown-envoy`) | sedan | 209.946 | 33.000 | 1.217 | 19.113 | 8.500 | 6.371 / 2.165 | 1.148 / 2.956 | 8 |
| Crown Sovereign (`crown-sovereign`) | sedan | 233.155 | 37.000 | 1.350 | 23.566 | 8.500 | 6.371 / 2.165 | 1.146 / 2.955 | 8 |
| Harbor Diplomat (`harbor-diplomat`) | sedan | 198.400 | 31.000 | 1.150 | 17.019 | 8.500 | 6.371 / 2.165 | 1.149 / 2.956 | 8 |
| Marlow Four (`marlow-four`) | sedan | 197.739 | 30.000 | 1.117 | 16.008 | 8.500 | 6.371 / 2.165 | 1.150 / 2.957 | 8 |
| Vesper Fleetline (`vesper-fleetline`) | sedan | 206.622 | 32.000 | 1.183 | 18.055 | 8.500 | 6.371 / 2.165 | 1.149 / 2.956 | 8 |
| Sterling Sable (`sterling-sable`) | sedan | 243.109 | 38.000 | 1.383 | 24.730 | 8.500 | 6.371 / 2.165 | 1.145 / 2.955 | 8 |
| Alder Executive (`alder-executive`) | sedan | 231.206 | 36.000 | 1.317 | 22.421 | 8.500 | 6.371 / 2.165 | 1.067 / 2.955 | 8 |
| Meridian 240 (`meridian-240`) | sedan | 216.387 | 33.000 | 1.217 | 19.113 | 8.500 | 6.371 / 2.165 | 1.148 / 2.956 | 8 |
| Roan Classic (`roan-classic`) | sedan | 178.409 | 28.000 | 1.050 | 14.060 | 8.500 | 6.371 / 2.165 | 1.248 / 2.957 | 8 |
| Fable S (`fable-s`) | sedan | 230.983 | 35.000 | 1.283 | 21.297 | 8.500 | 6.371 / 2.165 | 1.059 / 2.955 | 8 |
| Senator V8 (`senator-v8`) | sedan | 251.263 | 39.000 | 1.417 | 25.912 | 8.500 | 6.371 / 2.165 | 1.145 / 2.954 | 8 |
| Aster Estate (`aster-estate`) | wagon | 192.102 | 29.000 | 1.083 | 15.021 | 8.000 | 6.371 / 2.165 | 1.087 / 2.951 | 8 |
| Harbor Longroof (`harbor-longroof`) | wagon | 192.087 | 30.000 | 1.117 | 16.008 | 8.000 | 6.371 / 2.165 | 1.086 / 2.951 | 8 |
| Meridian Touring (`meridian-touring`) | wagon | 220.118 | 34.000 | 1.250 | 20.194 | 8.000 | 6.371 / 2.165 | 1.022 / 2.951 | 8 |
| Roan Family (`roan-family`) | wagon | 172.557 | 27.000 | 1.017 | 13.124 | 8.000 | 6.371 / 2.165 | 1.087 / 2.951 | 8 |
| Alder Country (`alder-country`) | wagon | 214.278 | 33.000 | 1.217 | 19.113 | 8.000 | 6.371 / 2.165 | 1.085 / 2.951 | 8 |
| Union Traveller (`union-traveller`) | wagon | 181.286 | 28.000 | 1.050 | 14.060 | 8.000 | 6.371 / 2.165 | 1.087 / 2.951 | 8 |
| Fable Trek (`fable-trek`) | wagon | 227.287 | 35.000 | 1.283 | 21.297 | 8.000 | 6.371 / 2.165 | 0.997 / 2.950 | 8 |
| Crown Wagon (`crown-wagon`) | wagon | 203.674 | 32.000 | 1.183 | 18.055 | 8.000 | 6.371 / 2.165 | 1.086 / 2.951 | 8 |
| Vandal GT (`vandal-gt`) | coupe | 267.855 | 40.000 | 1.350 | 25.341 | 10.000 | 6.371 / 2.165 | 1.319 / 2.956 | 8 |
| Vandal Sport (`vandal-sport`) | coupe | 248.205 | 37.000 | 1.250 | 22.000 | 10.000 | 6.371 / 2.165 | 1.181 / 2.958 | 8 |
| Revere SS (`revere-ss`) | fastback | 273.473 | 41.000 | 1.467 | 28.333 | 9.000 | 6.371 / 2.165 | 1.446 / 2.946 | 8 |
| Outlaw 350 (`outlaw-350`) | fastback | 270.965 | 40.000 | 1.433 | 27.113 | 9.000 | 6.371 / 2.165 | 1.486 / 2.946 | 8 |
| Cinder Fastback (`cinder-fastback`) | fastback | 256.139 | 38.000 | 1.383 | 24.730 | 9.000 | 6.371 / 2.165 | 1.448 / 2.946 | 8 |
| Sabre Six (`sabre-six`) | coupe | 235.468 | 35.000 | 1.200 | 19.870 | 10.000 | 6.371 / 2.165 | 1.218 / 2.959 | 8 |
| Meridian GT (`meridian-gt`) | coupe | 261.535 | 39.000 | 1.317 | 24.209 | 10.000 | 6.371 / 2.165 | 1.117 / 2.957 | 8 |
| Marlow Coupe (`marlow-coupe`) | coupe | 219.755 | 33.000 | 1.133 | 17.820 | 10.000 | 6.371 / 2.165 | 1.329 / 2.960 | 8 |
| Roan Hardtop (`roan-hardtop`) | fastback | 221.010 | 34.000 | 1.250 | 20.194 | 9.000 | 6.371 / 2.165 | 1.451 / 2.946 | 8 |
| Bandit RT (`bandit-rt`) | fastback | 282.421 | 42.000 | 1.500 | 29.569 | 9.000 | 6.371 / 2.165 | 1.505 / 2.946 | 8 |
| Nova Club (`nova-club`) | coupe | 241.844 | 36.000 | 1.233 | 20.925 | 10.000 | 6.371 / 2.165 | 1.324 / 2.958 | 8 |
| Copperhead (`copperhead`) | fastback | 262.178 | 39.000 | 1.417 | 25.912 | 9.000 | 6.371 / 2.165 | 1.359 / 2.946 | 8 |
| Kestrel RS (`kestrel-rs`) | coupe | 294.997 | 44.000 | 1.317 | 27.397 | 10.000 | 6.371 / 2.165 | 1.050 / 2.950 | 8 |
| Falcon Turbo (`falcon-turbo`) | coupe | 308.828 | 46.000 | 1.383 | 29.649 | 10.000 | 6.371 / 2.165 | 1.074 / 2.949 | 8 |
| Vireo Targa (`vireo-targa`) | convertible | 288.719 | 43.000 | 1.333 | 27.089 | 9.500 | 6.371 / 2.165 | 1.003 / 2.944 | 8 |
| Radian Sport (`radian-sport`) | coupe | 301.255 | 45.000 | 1.350 | 28.517 | 10.000 | 6.371 / 2.165 | 0.975 / 2.950 | 8 |
| Solstice (`solstice`) | convertible | 274.492 | 41.000 | 1.283 | 24.869 | 9.500 | 6.371 / 2.165 | 1.005 / 2.945 | 8 |
| Mariner Spider (`mariner-spider`) | convertible | 259.499 | 39.000 | 1.233 | 22.715 | 9.500 | 6.371 / 2.165 | 1.007 / 2.947 | 8 |
| Comet R (`comet-r`) | coupe | 282.737 | 42.000 | 1.267 | 25.203 | 10.000 | 6.371 / 2.165 | 1.051 / 2.951 | 8 |
| Zenith 8 (`zenith-8`) | coupe | 320.940 | 48.000 | 1.417 | 31.956 | 10.000 | 6.371 / 2.165 | 1.047 / 2.949 | 8 |
| Revere Open (`revere-open`) | convertible | 247.213 | 37.000 | 1.183 | 20.629 | 9.500 | 6.371 / 2.165 | 1.209 / 2.948 | 8 |
| Lark Roadster (`lark-roadster`) | convertible | 243.676 | 36.000 | 1.150 | 19.615 | 9.500 | 6.371 / 2.165 | 1.010 / 2.949 | 8 |
| Trailhound (`trailhound`) | suv | 193.985 | 30.000 | 1.117 | 16.008 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Ridgeback (`ridgeback`) | suv | 205.679 | 32.000 | 1.183 | 18.055 | 7.500 | 6.371 / 2.165 | 1.025 / 2.941 | 8 |
| Summit XL (`summit-xl`) | suv | 211.475 | 33.000 | 1.217 | 19.113 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Bramble 4×4 (`bramble-4x4`) | suv | 178.191 | 27.000 | 1.017 | 13.124 | 7.500 | 6.371 / 2.165 | 1.082 / 2.960 | 8 |
| Alder Overland (`alder-overland`) | suv | 217.739 | 34.000 | 1.250 | 20.194 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Mesa Sport (`mesa-sport`) | suv | 225.452 | 35.000 | 1.283 | 21.297 | 7.500 | 6.371 / 2.165 | 1.081 / 2.941 | 8 |
| Grit Scout (`grit-scout`) | suv | 168.969 | 26.000 | 0.983 | 12.216 | 7.500 | 6.371 / 2.165 | 1.071 / 2.940 | 8 |
| Northstar (`northstar`) | suv | 200.311 | 31.000 | 1.150 | 17.019 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Union Half Ton (`union-half-ton`) | pickup | 190.194 | 29.000 | 1.133 | 15.598 | 7.500 | 6.371 / 2.165 | 1.226 / 2.930 | 8 |
| Workhorse (`workhorse`) | pickup | 176.210 | 27.000 | 1.050 | 13.632 | 7.500 | 6.371 / 2.165 | 1.226 / 2.929 | 8 |
| Longhorn (`longhorn`) | pickup | 202.077 | 31.000 | 1.200 | 17.666 | 7.500 | 6.371 / 2.165 | 1.225 / 2.931 | 8 |
| Mesa Pickup (`mesa-pickup`) | pickup | 209.246 | 32.000 | 1.233 | 18.738 | 7.500 | 6.371 / 2.165 | 1.225 / 2.931 | 8 |
| Ridgeback Crew (`ridgeback-crew`) | pickup | 196.151 | 30.000 | 1.167 | 16.620 | 7.500 | 6.371 / 2.165 | 1.226 / 2.931 | 8 |
| Bramble Ute (`bramble-ute`) | pickup | 184.592 | 28.000 | 1.100 | 14.602 | 7.500 | 6.371 / 2.165 | 1.226 / 2.930 | 8 |
| Sundog (`sundog`) | pickup | 216.387 | 33.000 | 1.267 | 19.833 | 7.500 | 6.371 / 2.165 | 1.296 / 2.931 | 8 |
| Ironwood (`ironwood`) | pickup | 168.084 | 26.000 | 1.017 | 12.691 | 7.500 | 6.371 / 2.165 | 1.226 / 2.929 | 8 |
| Union Panel (`union-panel`) | van | 161.233 | 25.000 | 1.067 | 12.777 | 7.000 | 6.371 / 2.165 | 1.128 / 2.872 | 8 |
| Union Family (`union-family`) | minibus | 173.533 | 27.000 | 1.100 | 14.183 | 6.500 | 6.371 / 2.165 | 1.075 / 2.822 | 8 |
| Harbor Shuttle (`harbor-shuttle`) | minibus | 165.679 | 26.000 | 1.067 | 13.206 | 6.500 | 6.371 / 2.165 | 1.073 / 2.820 | 8 |
| Alder Voyager (`alder-voyager`) | minibus | 190.553 | 30.000 | 1.217 | 17.279 | 6.500 | 6.371 / 2.165 | 1.079 / 2.827 | 8 |
| Roam Camper (`roam-camper`) | van | 151.295 | 24.000 | 1.033 | 11.822 | 7.000 | 6.371 / 2.165 | 1.127 / 2.870 | 8 |
| Union Window (`union-window`) | minibus | 159.291 | 25.000 | 1.017 | 12.257 | 6.500 | 6.371 / 2.165 | 1.071 / 2.818 | 8 |
| Wren 50 (`wren-50`) | scooter | 144.217 | 21.000 | 0.867 | 8.770 | 3.000 | 6.371 / 2.165 | 0.926 / 2.901 | 8 |
| Wren 125 (`wren-125`) | scooter | 179.400 | 26.000 | 1.067 | 13.206 | 3.000 | 6.371 / 2.165 | 0.908 / 2.890 | 8 |
| Parcel Scooter (`parcel-scooter`) | scooter | 157.827 | 23.000 | 0.950 | 10.451 | 3.000 | 6.371 / 2.165 | 0.918 / 2.896 | 8 |
| Sparrow 250 (`sparrow-250`) | motorcycle | 236.857 | 34.000 | 1.100 | 17.643 | 4.000 | 6.371 / 2.165 | 1.029 / 2.913 | 8 |
| Nightrider (`nightrider`) | motorcycle | 278.371 | 40.000 | 1.267 | 23.783 | 4.000 | 6.371 / 2.165 | 1.019 / 2.908 | 8 |
| Sidewinder (`sidewinder`) | motorcycle | 312.975 | 45.000 | 1.400 | 29.372 | 4.000 | 6.371 / 2.165 | 0.942 / 2.904 | 8 |
| Iron Mule (`iron-mule`) | motorcycle | 240.209 | 35.000 | 1.117 | 18.619 | 4.000 | 6.371 / 2.165 | 1.092 / 2.912 | 8 |
| Trailfox (`trailfox`) | motorcycle | 231.999 | 33.000 | 1.067 | 16.688 | 4.000 | 6.371 / 2.165 | 0.947 / 2.914 | 8 |
| Regent Cab (`regent-cab`) | sedan | 206.622 | 32.000 | 1.183 | 18.055 | 8.500 | 6.371 / 2.165 | 1.149 / 2.956 | 8 |
| Fleetline Taxi (`fleetline-taxi`) | sedan | 199.848 | 31.000 | 1.150 | 17.019 | 8.500 | 6.371 / 2.165 | 1.149 / 2.956 | 8 |
| Union Maxicab (`union-maxicab`) | minibus | 173.051 | 27.000 | 1.100 | 14.183 | 6.500 | 6.371 / 2.165 | 1.075 / 2.822 | 8 |
| Union Courier (`union-courier`) | van | 181.730 | 28.000 | 1.183 | 15.821 | 7.000 | 6.371 / 2.165 | 1.131 / 2.876 | 8 |
| Parcel Express (`parcel-express`) | van | 188.528 | 29.000 | 1.217 | 16.893 | 7.000 | 6.371 / 2.165 | 1.132 / 2.878 | 8 |
| Dockrunner (`dockrunner`) | van | 153.883 | 24.000 | 1.033 | 11.822 | 7.000 | 6.371 / 2.165 | 1.127 / 2.870 | 8 |
| Union Refrigerated (`union-refrigerated`) | box-truck | 143.728 | 23.000 | 1.033 | 11.385 | 6.000 | 6.371 / 2.165 | 1.045 / 2.693 | 8 |
| Mercer Bakery Van (`mercer-bakery`) | van | 155.724 | 24.000 | 1.033 | 11.822 | 7.000 | 6.371 / 2.165 | 1.127 / 2.870 | 8 |
| Market Florist (`market-florist`) | van | 162.994 | 25.000 | 1.067 | 12.777 | 7.000 | 6.371 / 2.165 | 1.128 / 2.872 | 8 |
| Union Box (`union-box`) | box-truck | 144.097 | 24.000 | 1.067 | 12.346 | 6.000 | 6.371 / 2.165 | 1.048 / 2.697 | 8 |
| Atlas Mover (`atlas-mover`) | box-truck | 149.800 | 25.000 | 1.117 | 13.341 | 6.000 | 6.371 / 2.165 | 1.051 / 2.701 | 8 |
| Paper Route Truck (`paper-route`) | box-truck | 158.476 | 26.000 | 1.150 | 14.366 | 6.000 | 6.371 / 2.165 | 1.054 / 2.704 | 8 |
| Harbor Flatbed (`harbor-flatbed`) | flatbed | 155.470 | 26.000 | 1.100 | 13.761 | 6.000 | 6.371 / 2.165 | 1.079 / 2.727 | 8 |
| Ironwood Stakeside (`ironwood-stakeside`) | flatbed | 143.309 | 24.000 | 1.033 | 11.822 | 6.000 | 6.371 / 2.165 | 1.074 / 2.720 | 8 |
| Quay Fuel Tanker (`quay-fuel`) | tanker | 134.183 | 23.000 | 1.083 | 11.916 | 5.500 | 6.371 / 2.165 | 1.003 / 2.534 | 8 |
| Vesper Citybus (`vesper-citybus`) | bus | 141.468 | 25.000 | 1.017 | 12.257 | 5.500 | 6.371 / 2.165 | 0.944 / 2.575 | 8 |
| Crosstown Bus (`crosstown-bus`) | bus | 143.309 | 24.000 | 0.983 | 11.339 | 5.500 | 6.371 / 2.165 | 0.940 / 2.571 | 8 |
| Ferry Connector (`ferry-connector`) | minibus | 168.745 | 27.000 | 1.100 | 14.183 | 6.500 | 6.371 / 2.165 | 1.075 / 2.822 | 8 |
| Hotel Shuttle (`hotel-shuttle`) | minibus | 173.886 | 28.000 | 1.133 | 15.187 | 6.500 | 6.371 / 2.165 | 1.076 / 2.824 | 8 |
| Rook Recovery Truck (`rook-recovery`) | tow-truck | 155.975 | 25.000 | 1.017 | 12.257 | 6.000 | 6.371 / 2.165 | 1.060 / 2.758 | 8 |
| Municipal Refuse (`municipal-refuse`) | garbage-truck | 126.576 | 22.000 | 0.950 | 10.007 | 5.000 | 6.371 / 2.165 | 0.891 / 2.506 | 8 |
| Grid Service Pickup (`grid-service`) | pickup | 177.027 | 27.000 | 1.050 | 13.632 | 7.500 | 6.371 / 2.165 | 1.226 / 2.929 | 8 |
| Waterworks Panel (`waterworks-panel`) | van | 155.724 | 24.000 | 1.033 | 11.822 | 7.000 | 6.371 / 2.165 | 1.127 / 2.870 | 8 |
| Vesper Patrol (`vesper-patrol`) | sedan | 214.382 | 32.000 | 1.067 | 16.273 | 8.000 | 6.371 / 2.165 | 1.096 / 2.960 | 8 |
| Regent Interceptor (`regent-interceptor`) | sedan | 226.808 | 34.000 | 1.133 | 18.220 | 8.000 | 6.371 / 2.165 | 1.095 / 2.959 | 8 |
| Fleetline Patrol (`fleetline-patrol`) | sedan | 207.977 | 31.000 | 1.033 | 15.332 | 8.000 | 6.371 / 2.165 | 1.097 / 2.961 | 8 |
| County Cruiser (`county-cruiser`) | sedan | 219.755 | 33.000 | 1.100 | 17.236 | 8.000 | 6.371 / 2.165 | 1.095 / 2.960 | 8 |
| Harbor Patrol SUV (`harbor-patrol-suv`) | suv | 199.214 | 30.000 | 1.117 | 16.008 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Detective Unmarked (`detective-unmarked`) | sedan | 226.115 | 34.000 | 1.133 | 18.220 | 8.000 | 6.371 / 2.165 | 1.095 / 2.959 | 8 |
| Traffic Motorcycle (`traffic-motorcycle`) | motorcycle | 262.746 | 38.000 | 1.200 | 21.663 | 4.000 | 6.371 / 2.165 | 1.022 / 2.909 | 8 |
| Police Transport Van (`police-transport`) | van | 174.004 | 27.000 | 1.150 | 14.777 | 7.000 | 6.371 / 2.165 | 1.130 / 2.875 | 8 |
| Vesper Pumper (`vesper-pumper`) | fire-engine | 173.901 | 29.000 | 1.050 | 14.485 | 6.000 | 6.371 / 2.165 | 0.948 / 2.656 | 8 |
| Vesper Ladder (`vesper-ladder`) | fire-engine | 156.687 | 27.000 | 0.983 | 12.652 | 6.000 | 6.371 / 2.165 | 0.943 / 2.650 | 8 |
| Fire Rescue Engine (`fire-rescue-engine`) | fire-engine | 181.782 | 30.000 | 1.083 | 15.439 | 6.000 | 6.371 / 2.165 | 0.950 / 2.659 | 8 |
| Fire Chief SUV (`fire-chief`) | suv | 213.379 | 33.000 | 1.217 | 19.113 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Brush Response (`brush-response`) | pickup | 189.790 | 29.000 | 1.133 | 15.598 | 7.500 | 6.371 / 2.165 | 1.226 / 2.930 | 8 |
| Vesper Ambulance (`vesper-ambulance`) | ambulance | 204.697 | 32.000 | 1.100 | 16.827 | 7.000 | 6.371 / 2.165 | 1.016 / 2.830 | 8 |
| Mercer Paramedic (`mercer-paramedic`) | van | 199.848 | 31.000 | 1.300 | 19.118 | 7.000 | 6.371 / 2.165 | 1.134 / 2.880 | 8 |
| County Rescue Ambulance (`county-rescue-ambulance`) | ambulance | 192.087 | 30.000 | 1.050 | 14.909 | 7.000 | 6.371 / 2.165 | 1.014 / 2.827 | 8 |
| Rapid Medic Estate (`rapid-medic`) | wagon | 227.727 | 35.000 | 1.283 | 21.297 | 8.000 | 6.371 / 2.165 | 1.085 / 2.950 | 8 |
| Harbor Rescue Truck (`harbor-rescue`) | box-truck | 173.886 | 28.000 | 1.233 | 16.509 | 6.000 | 6.371 / 2.165 | 1.058 / 2.710 | 8 |
| Flood Responder (`flood-responder`) | suv | 190.590 | 29.000 | 1.083 | 15.021 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Heavy Recovery (`heavy-recovery`) | tow-truck | 142.512 | 23.000 | 0.950 | 10.451 | 6.000 | 6.371 / 2.165 | 1.055 / 2.752 | 8 |
| SWAT Carrier (`swat-carrier`) | armored | 158.476 | 26.000 | 0.983 | 12.216 | 6.000 | 6.371 / 2.165 | 0.975 / 2.727 | 8 |
| SWAT Entry Van (`swat-entry-van`) | van | 179.411 | 28.000 | 1.183 | 15.821 | 7.000 | 6.371 / 2.165 | 1.131 / 2.876 | 8 |
| SWAT Command (`swat-command`) | box-truck | 148.950 | 24.000 | 1.067 | 12.346 | 6.000 | 6.371 / 2.165 | 1.048 / 2.697 | 8 |
| Riot Control Carrier (`riot-control`) | armored | 145.595 | 24.000 | 0.917 | 10.482 | 6.000 | 6.371 / 2.165 | 0.970 / 2.720 | 8 |
| Riot Water Cannon (`riot-water-cannon`) | tanker | 136.678 | 22.000 | 1.033 | 10.946 | 5.500 | 6.371 / 2.165 | 0.999 / 2.528 | 8 |
| Tactical Rescue APC (`tactical-rescue`) | apc | 152.753 | 25.000 | 0.950 | 11.335 | 5.500 | 6.371 / 2.165 | 0.777 / 2.595 | 8 |
| Federal Armored Unit (`federal-armored`) | armored | 173.886 | 28.000 | 1.050 | 14.060 | 6.000 | 6.371 / 2.165 | 0.979 / 2.733 | 8 |
| Command Communications (`command-communications`) | box-truck | 141.875 | 23.000 | 1.033 | 11.385 | 6.000 | 6.371 / 2.165 | 1.045 / 2.693 | 8 |
| Bastion Tank (`bastion-tank`) | tank | 111.145 | 19.000 | 0.767 | 6.930 | 4.000 | 6.371 / 2.165 | 0.505 / 2.245 | 8 |
| Bulwark Tank (`bulwark-tank`) | tank | 99.460 | 17.000 | 0.683 | 5.572 | 4.000 | 6.371 / 2.165 | 0.496 / 2.223 | 8 |
| Sentinel APC (`sentinel-apc`) | apc | 144.097 | 24.000 | 0.917 | 10.482 | 5.500 | 6.371 / 2.165 | 0.774 / 2.591 | 8 |
| Rampart APC (`rampart-apc`) | apc | 155.470 | 26.000 | 0.983 | 12.216 | 5.500 | 6.371 / 2.165 | 0.780 / 2.599 | 8 |
| Garrison Transport (`garrison-transport`) | flatbed | 149.000 | 25.000 | 1.067 | 12.777 | 6.000 | 6.371 / 2.165 | 1.077 / 2.724 | 8 |
| Recon Scout (`recon-scout`) | suv | 206.622 | 32.000 | 1.183 | 18.055 | 7.500 | 6.371 / 2.165 | 1.071 / 2.941 | 8 |
| Field Ambulance (`field-ambulance`) | ambulance | 172.557 | 27.000 | 0.950 | 12.211 | 7.000 | 6.371 / 2.165 | 1.009 / 2.822 | 8 |
| Garrison Fuel Truck (`garrison-fuel`) | tanker | 126.576 | 22.000 | 1.033 | 10.946 | 5.500 | 6.371 / 2.165 | 0.999 / 2.528 | 8 |
| Crown Fleet Sedan (`crown-fleet`) | sedan | 217.739 | 34.000 | 1.250 | 20.194 | 8.500 | 6.371 / 2.165 | 1.148 / 2.956 | 8 |
| Tess’s Customer Car (`tess-hatch`) | hatchback | 197.175 | 29.000 | 1.050 | 14.485 | 8.000 | 6.371 / 2.165 | 1.017 / 2.948 | 8 |
| Breakwater Freight Van (`breakwater-freight`) | van | 161.233 | 25.000 | 1.067 | 12.777 | 7.000 | 6.371 / 2.165 | 1.128 / 2.872 | 8 |
| Rival Courier (`rival-courier`) | coupe | 267.855 | 40.000 | 1.350 | 25.341 | 10.000 | 6.371 / 2.165 | 1.319 / 2.956 | 8 |
| Lou’s Panel Van (`lou-panel`) | van | 161.233 | 25.000 | 1.067 | 12.777 | 7.000 | 6.371 / 2.165 | 1.128 / 2.872 | 8 |
| Crown Armored Cash Truck (`crown-armored-cash`) | armored | 152.753 | 25.000 | 0.950 | 11.335 | 6.000 | 6.371 / 2.165 | 0.972 / 2.724 | 8 |
| Crown Limousine (`crown-limousine`) | limousine | 191.244 | 32.000 | 1.233 | 18.738 | 6.500 | 6.371 / 2.165 | 1.008 / 2.742 | 8 |
| County Prison Bus (`prison-bus`) | bus | 132.276 | 23.000 | 0.950 | 10.451 | 5.500 | 6.371 / 2.165 | 0.937 / 2.565 | 8 |
| Blue Hour Broadcast Van (`blue-hour-broadcast`) | van | 168.084 | 26.000 | 1.100 | 13.761 | 7.000 | 6.371 / 2.165 | 1.129 / 2.874 | 8 |
| Vesper News Truck (`vesper-news`) | box-truck | 154.742 | 25.000 | 1.117 | 13.341 | 6.000 | 6.371 / 2.165 | 1.051 / 2.701 | 8 |
| Morrow Funeral Coach (`funeral-coach`) | wagon | 181.730 | 28.000 | 1.050 | 14.060 | 8.000 | 6.371 / 2.165 | 1.087 / 2.951 | 8 |
| Union Service Cover (`union-service-cover`) | van | 183.815 | 28.000 | 1.183 | 15.821 | 7.000 | 6.371 / 2.165 | 1.131 / 2.876 | 8 |
| Quay Forklift (`quay-forklift`) | forklift | 86.745 | 13.000 | 0.583 | 3.567 | 5.000 | 6.371 / 2.165 | 0.923 / 2.977 | 8 |
| Warehouse Reach (`warehouse-reach`) | forklift | 74.543 | 11.000 | 0.483 | 2.554 | 5.000 | 6.371 / 2.165 | 0.918 / 2.978 | 8 |
| Ironwood Loader (`ironwood-loader`) | loader | 97.502 | 16.000 | 0.667 | 5.153 | 4.500 | 6.371 / 2.165 | 0.721 / 2.673 | 8 |
| Quinn Scrap Loader (`quinn-scrap-loader`) | loader | 86.914 | 14.000 | 0.600 | 3.956 | 4.500 | 6.371 / 2.165 | 0.706 / 2.652 | 8 |
| Fieldhand Tractor (`fieldhand-tractor`) | tractor | 108.196 | 17.000 | 0.783 | 6.342 | 4.000 | 6.371 / 2.165 | 0.890 / 2.883 | 8 |
| Municipal Tractor (`municipal-tractor`) | tractor | 101.160 | 16.000 | 0.733 | 5.630 | 4.000 | 6.371 / 2.165 | 0.886 / 2.879 | 8 |
| Heavy Hauler (`heavy-hauler`) | flatbed | 129.359 | 22.000 | 0.950 | 10.007 | 6.000 | 6.371 / 2.165 | 1.068 / 2.712 | 8 |
| Intercity Coach (`intercity-coach`) | bus | 148.976 | 27.504 | 1.117 | 14.686 | 5.500 | 6.371 / 2.165 | 0.953 / 2.587 | 8 |
| Vandal Circuit (`vandal-circuit`) | coupe | 315.724 | 47.000 | 1.400 | 30.797 | 10.000 | 6.371 / 2.165 | 0.942 / 2.949 | 8 |
| Kestrel Endurance (`kestrel-endurance`) | coupe | 327.124 | 49.000 | 1.450 | 33.129 | 10.000 | 6.371 / 2.165 | 0.960 / 2.948 | 8 |
| Comet Rally (`comet-rally`) | hatchback | 260.339 | 38.000 | 1.333 | 23.885 | 8.000 | 6.371 / 2.165 | 0.906 / 2.939 | 8 |
| Ridgeback Rally (`ridgeback-rally`) | suv | 237.672 | 36.000 | 1.317 | 22.421 | 7.500 | 6.371 / 2.165 | 0.916 / 2.941 | 8 |
| Outlaw Drag (`outlaw-drag`) | fastback | 355.855 | 52.000 | 1.783 | 42.723 | 9.000 | 6.371 / 2.165 | 1.516 / 2.846 | 8 |
| Revere Stock Car (`revere-stock`) | fastback | 302.567 | 45.000 | 1.583 | 33.372 | 9.000 | 6.371 / 2.165 | 1.143 / 2.946 | 8 |
| Roan Demolition (`roan-demolition`) | sedan | 202.481 | 30.000 | 1.117 | 16.008 | 8.500 | 6.371 / 2.165 | 1.150 / 2.957 | 8 |
| Ironwood Monster (`ironwood-monster`) | monster | 227.810 | 34.000 | 1.350 | 21.764 | 6.000 | 6.371 / 2.165 | 1.360 / 2.892 | 8 |
| Thunderjaw (`thunderjaw`) | monster | 241.844 | 36.000 | 1.417 | 24.145 | 6.000 | 6.371 / 2.165 | 1.360 / 2.894 | 8 |
| Dune Skipper (`dune-skipper`) | buggy | 241.415 | 35.000 | 1.283 | 21.297 | 6.000 | 6.371 / 2.165 | 1.070 / 2.937 | 8 |
| Quarry Buggy (`quarry-buggy`) | buggy | 227.933 | 33.000 | 1.217 | 19.113 | 6.000 | 6.371 / 2.165 | 1.073 / 2.939 | 8 |
| Sidewinder Race (`sidewinder-race`) | motorcycle | 340.754 | 49.000 | 1.500 | 34.103 | 4.000 | 6.371 / 2.165 | 0.901 / 2.902 | 8 |
| Heritage Open Top (`heritage-open`) | convertible | 206.622 | 32.000 | 1.033 | 15.754 | 9.500 | 6.371 / 2.165 | 1.014 / 2.952 | 8 |
| Festival Float Truck (`festival-float`) | flatbed | 95.672 | 15.000 | 0.667 | 4.738 | 6.000 | 6.371 / 2.165 | 1.030 / 2.663 | 8 |
| Seabreeze Ice Cream (`ice-cream-van`) | van | 150.960 | 23.000 | 0.983 | 10.898 | 7.000 | 6.371 / 2.165 | 1.125 / 2.868 | 8 |
| Track Support Truck (`track-support`) | tow-truck | 169.903 | 27.000 | 1.100 | 14.183 | 6.000 | 6.371 / 2.165 | 1.064 / 2.764 | 8 |
