<!-- Lane: quick | standard | deep (AGENTS.md, Lanes and merging). tooling/checks/lane.mjs reads the two lines below. -->
Lane: standard
<!-- Review: pending, then "pass (<model>) <head sha>" once the reviewer agent passes that commit; a quick PR says none. -->
Review: pending

## What changed

## Gates
<!-- The last line of each, run on the final commit. -->
- `npm run build`:
- `node tooling/checks/check.mjs`:
- `node tooling/checks/check.mjs --self-test --force --affected main`:
- `node tooling/checks/review.mjs`: NOT RUN, or its result

## Follow-ups
