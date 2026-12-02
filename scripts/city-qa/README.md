# Production city render fixture

This development-only page uses `GameRenderer` and `createGame(WORLD, 1998)` directly. It is not imported by the game entry point and is not a replacement renderer. The city materials, profiled geometry, signs, water, lighting and post-processing come from the production renderer.

The nine centers and view heights match `scripts/render-city-review.mjs`: rail crossing, Switchyard, Rook and Venn, harbor, Blackglass, Low Ward, Crown Hill, Municipal Core and freighter. Rail, harbor and wet Blackglass use high quality; the other six use low quality. All frames use autumn, fixed simulation time zero and reduced motion. Blackglass uses rain conditions, including wet surfaces; reduced motion intentionally disables precipitation particles. Seeded traffic and pedestrians stay frozen. The offshore freighter crop keeps the player on land and uses `snapToPlayer` to establish its inspection camera before the paused render.

With the Vite development server running, open `/scripts/city-qa/index.html`. The location selector exposes the same views used in CI.

## Existing Playwright runner integration

The helper reuses the caller's browser and development-server origin. It launches neither. From `scripts/arsenal-qa/run.mjs`:

```js
import { captureCityReview } from '../city-qa/capture.mjs';

// Run after the existing acceptance cases, before the caller closes its browser.
report.city = await captureCityReview(browser, origin, path.join(output, 'city'));
```

`captureCityReview(browser, origin, output)` creates and closes its own page at 1120 × 700, with device scale factor one. It writes nine PNGs, `report.json`, and `index.html`. If a check fails it also attempts `failure.png`, persists the failed report, disposes the fixture, closes its page, and throws to the caller. It leaves the caller's browser and server running.

## Checks and evidence boundaries

- Every observed WebGL program must compile and link, and a production city profile shader must be present.
- A synchronous read of the actual WebGL framebuffer must contain opaque, varied, nonblack pixels. HTML labels cannot satisfy this check.
- Render and city statistics and camera transforms must be finite. City geometry batches, shared materials and sign textures use the existing `city-world.test.ts` budgets. Nearby city batches must remain bounded and exclude most distant city batches.
- The camera must match the fixed crop center and scale. Production quality, shadow, render-scale, climate and paused-state settings are checked.
- Page errors, console errors, failed network requests, HTTP error responses and WebGL/context errors fail the run.

The report records the actual native program checks, enabled render passes, render-call counts, framebuffer sample statistics and camera transforms. Render-call counts include enabled passes and are not frame-rate measurements. This is a focused render integration regression with reviewable images; it does not replace gameplay, collision, input, animation or cross-platform visual QA. The separate offline CPU reviewer remains geometry-only evidence.
