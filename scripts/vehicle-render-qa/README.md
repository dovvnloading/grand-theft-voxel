# Vehicle rendering acceptance

Run `node node_modules/typescript/bin/tsc -p scripts/vehicle-render-qa/tsconfig.json`, then `node scripts/vehicle-render-qa/run.mjs` in a browser-enabled CI runner with Playwright Chromium installed.

The street fixture uses production `createVehicleMesh`/`poseVehicle`, `VehicleLighting`, `VehicleEffects`, and `CityLighting`. It checks shader compilation and framebuffer content before capturing intact cars, real headlights, front and side damage, sustained fire, explosions, wrecks and tire marks in high, low and comfort settings. Headlight-on/off samples compare illuminated pavement with pavement behind a solid wall. Repeated warmed state transitions must keep geometry, texture and shader-program counts unchanged.

The final seven frames use the full production `GameRenderer` at its normal **77-metre stationary driving view**, without enlarging vehicles. They show the same intact/damaged/burning/exploding/wreck states on the real city streets, including low and comfort modes. Simulation damage semantics have separate unit/integration coverage; authored fixture states here isolate presentation.

Screenshots, an HTML contact sheet and complete JSON measurements are written under `artifacts/vehicle-render-qa/`. These are rendering and resource checks, not measurements of physical-device frame rate. No production debug controls or assets are added to the shipped game.
