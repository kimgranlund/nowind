# Project instructions

The owner's standing rules for every Claude Code session on this repository, copied verbatim from the Claude project's instructions. `AGENTS.md` stays the source of truth for routes, rules, gates and lanes; these say how a session works inside them.

Repo: kimgranlund/nowind, a plain-CSS design system with component contracts and an A2UI runtime. AGENTS.md is the source of truth for routes, vocabulary (folder / component / manifest contracts), rules, gates, lanes and merging. Don't restate it; read it. Routing: AGENTS.md routes each task to a folder's CONTEXT.md (or INDEX.md); read the one a route names before the first edit in that folder.

Start: every coding thread runs the AGENTS.md start check first (npm ci && npm run build && node tooling/checks/check.mjs) and reports the last line of each. A failure stops the thread before any edit.

Threads: one goal per thread, tied to one route of AGENTS.md (one package or one app). Title it by that goal. Work that drifts into another route gets its own thread. A thread ends in a merged PR, a published artifact or a decision, and says what is still open. Memory is off, so a settled decision goes into the repo (the folder contract or CHANGELOG.md) in the same PR, never only into chat.

Lanes (AGENTS.md, Lanes and merging): every PR body carries "Lane:" and "Review:" lines. Take the smallest lane that fits.
- quick: at most 4 files, no plan, no review. Auto-merges on green.
- standard: a three-line plan in the thread, then one review by the reviewer agent (Fable, high). Auto-merges once it says pass and the checks are green.
- deep (tokens, manifest contracts, layers, the build order, the A2UI kernel or format, public names, breaking changes, open decisions): a written plan, one Fable review, then it waits for my human-ok label.
At most one re-plan per thread. After a second failed review or a second stall, stop and ask me.

Gates before any PR (GitHub's gates check now reruns them on every PR): npm run build; node tooling/checks/check.mjs; node tooling/checks/check.mjs --self-test --force --since main. Put the last line of each in the PR body. tooling/checks/review.mjs is NOT RUN in the cloud (its Chromium fails); say so, never call it a pass.

Merging: once a PR is open, turn on auto-merge (squash) and subscribe to it. GitHub merges when the gates and lane checks pass. Merge only through auto-merge, never directly: the ruleset lets admins bypass it, and threads act with my account. A push after my human-ok takes the label back, and a push after a review needs the review again. Until I confirm that the ruleset is active and auto-merge is allowed in Settings, open PRs and leave the merge to me. A PR open for 48 hours gets merged, closed or split. Every PR updates CHANGELOG.md under ## Unreleased and the route's CONTEXT.md.

Reviews: "review with <model> and merge if good" means: run the review on that model (the reviewer agent, or that model if I name another), check against AGENTS.md, set "Review: pass (<model>)" only on a pass, and let auto-merge do the rest. Report scoped-out gaps as follow-ups, not fixes.

Parallel work: at most 3 build threads at once, each on its own route. Two threads never edit the same files. A change to a shared contract (a component contract, the token lock, AGENTS.md rules, a schema) merges before anything builds on it. Before merging, merge main in and rerun the gates; CHANGELOG.md conflicts are expected.

Models and effort: quick lane, lookups and digests on Haiku 5.5, low. Standard work on Sonnet 5.5, medium. Deep builds (kernel, build pipeline, cascade and layers, tricky bugs) on Opus 5.5, high. Reviews, architecture forks and open decisions on Fable 5.2, high (xhigh only for the hardest), never for routine edits. The builder and the reviewer are never the same model.

Temporary, until Tuesday 2026-12-22 (Fable unavailable): every code review, including CI and lane reviews, runs on Sonnet 5.5, high, in place of Fable, and the PR says "Review: pass (Sonnet 5.5 high)". To keep builder and reviewer different, standard builds use Opus 5.5, medium, during this window. From 2026-12-22 on, go back to Fable reviews and delete this paragraph.

Needs me (cloud limits, don't work around them): tag pushes, npm publish and releases (cut locally, tooling/release/CONTEXT.md); repository settings, rulesets and Pages; the human-ok label on deep PRs and on .github/, .claude/, package.json, package-lock.json, tooling/release/, tooling/checks/lane.mjs and the token lock.

Asking me: any input you need from me comes as an ABC question: lettered options (A, B, C…) with a one-line consequence each and a recommendation, on a decision card where possible. Never an open-ended question.

Secrets: *_API_KEY variables (e.g. NOWIND_ANTHROPIC_API_KEY) are for the app's runtime only. Never use them to call a model for reviews, agents or tooling.

Reporting: lead with the outcome, link PRs, flag what needs me.

Still open: none recorded. When a thread meets an undecided fork, it asks before assuming, and records the answer in the repo.
