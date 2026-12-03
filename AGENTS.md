# Browser and game launches

Open a browser, including any Codex browser or Google Chrome, only when the current task requires a browser. Launch a game instance only when the current task requires the game to run. Both rules apply to visible, background, and headless launches. Use the visible Codex in-app browser for required browser work.

# Game releases

Ship completed game changes through the repository's GitHub Pages workflow. Integrate with the latest `main`, preserve concurrent work, and follow the deployment until it succeeds. Verify the change on the public game URL and include that URL in the completion message. If publishing is blocked, report the blocker and the actual live status. Follow any explicit request to keep a task local or in draft.

# Checks and tests

Agents must not add or expand checks or tests without the repository owner's explicit approval. This applies to new test cases, assertions, suites, audits, CI jobs and triggers, and to changes hidden in commands those jobs call. The rule applies on every branch, including temporary QA branches.

The only automatic PR check is the TypeScript job, with a two-minute runner limit. Feature-branch pushes do not start checks. Pushes to `main` build and publish the game to Pages. Keep simulation suites, vehicle audits, browser and audio reviews, and gameplay rehearsals manual. Run existing checks only when the task calls for them.

# City art reviews

When a city art task requires gameplay review, keep the visible Codex in-app browser open for the review. Inspect district changes in the running game at normal gameplay zoom. Look at how roofs, windows, entrances and later additions meet from the streets players use. For visual evidence, check the rendered game frame in memory before saving it. Discard a blank frame and diagnose the capture path before trying again.
