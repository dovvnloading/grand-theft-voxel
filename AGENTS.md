# UI and styling

Never use teal or gold, separately or together, in any UI or styling. This includes prototypes, themes, accents, highlights, and gradients on every branch.

# Game releases

Ship completed game changes through the repository's GitHub Pages workflow. Integrate with the latest `main`, preserve concurrent work, and follow the deployment until it succeeds. Verify the change on the public game URL and include that URL in the completion message. If publishing is blocked, report the blocker and the actual live status. Follow any explicit request to keep a task local or in draft. Do not stop at a local result or ask the owner for a separate go-ahead to publish a change they asked for.

# Mission scope and dialogue production

The owner's explicit instructions set the mission scope. Leave unspecified quantities open. A reference to existing clips identifies the material being discussed. Never turn it into a quota, choose a replacement number, or add dialogue to fill gameplay events.

Before using ElevenLabs, read the requested dialogue and check the takes already on disk. Keep the originals and edit copies for level, timing, pauses and cue boundaries. Several triggers can use excerpts from one performance. Generate only a specifically needed line or performance that the existing takes cannot supply and the owner's instructions cover. Get direction for any proposed expansion before recording it. Honor requests to skip audio previews.

When the owner rejects a performance for a rewrite, preserve it in the archive and use a fresh performance of the revised dialogue.

# Mandatory approval for browsers, the game, and headless tasks

**Do not perform any action listed below unless the user has both explicitly instructed you to perform that specific action and explicitly approved it for the current task.**

- Open or control any browser, window, or tab, including the Codex in-app browser and Google Chrome. This includes navigating or reloading an existing tab.
- Launch, run, or reload any game instance, including a local build, a preview, or the public game.
- Start any headless task, including headless tests and automation. This applies even when the task uses neither a browser nor the game.

Apply the rule to each action, whether started directly or through a script, test runner, preview tool, CI workflow, or another agent. The GitHub Pages publish workflow that a release push to `main` starts is exempt. Approval to run the game does not grant approval to open a browser or start a headless task. The user may instruct and approve multiple named actions in one message.

Never infer instruction or approval from task necessity, an existing session, a previous task, or a request to fix, test, review or verify. This rule takes precedence over all QA, browser preference and city review instructions. If either instruction or approval is missing, leave the action unstarted. If that blocks the requested result, ask the user for the specific instruction and approval, then wait. Use the visible Codex in-app browser for browser work the user has instructed and approved there.

# Playtesting is opt-in

**Default to no playtest.** For code changes with little or no observable gameplay feedback, verify the specific behavior that changed. Trace callers for a refactor, compare inputs and expected outputs for a logic change, or inspect the generated artifact for a packaging change. Use relevant existing test results when available. Starting a new headless check requires the explicit instruction and approval described above.

Do not add a routine gameplay smoke test to the plan, ask for permission to do one, or treat its absence as unfinished QA. Unless the user specifically requests a playtest, raise one only if you can name a concrete acceptance criterion that can only be evaluated in the running game, such as whether a line of dialogue is audible over traffic. State what the session would establish and wait for explicit instruction and approval. When the requested behavior can be verified outside the game, complete the task with that evidence.

# Checks and tests

Agents must not add or expand checks or tests without the repository owner's explicit approval. This applies to new test cases, assertions, suites, audits, CI jobs and triggers, and to changes hidden in commands those jobs call. The rule applies on every branch, including temporary QA branches.

The only automatic PR check is the TypeScript job, with a two-minute runner limit. Feature-branch pushes do not start checks. Pushes to `main` build and publish the game to Pages. Keep simulation suites, vehicle audits, browser and audio reviews, and gameplay rehearsals manual. Run existing checks only when the task calls for them.

# City art reviews

Once the user has explicitly instructed and approved running the game and using the visible Codex in-app browser for a city review, keep that browser open for the review. Inspect district changes in the running game at normal gameplay zoom. Look at how roofs, windows, entrances and later additions meet from the streets players use. For visual evidence, check the rendered game frame in memory before saving it. Discard a blank frame and diagnose the capture path before trying again.
