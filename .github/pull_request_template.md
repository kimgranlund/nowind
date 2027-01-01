<!-- Lane: quick | standard | deep (AGENTS.md, Lanes and merging). tooling/checks/lane.mjs reads the two lines below. -->
Lane: standard
<!-- Review: pending, then "pass (<model>) <head sha>" once the reviewer agent passes that commit; a quick PR says none. -->
<!-- gpt-6.2-sol is eligible only before 2027-01-02 16:00 UTC. -->
Review: pending

## What changed

## Checks
<!-- The last line of each, run on the final commit (AGENTS.md, After a change). GitHub runs the whole self-test. -->
- `npm run build`:
- `node tooling/checks/check.mjs`:
- `npm test -w <package>`, each package changed, and each break changed in `tooling/checks/`:
- `node tooling/checks/review.mjs all`: its result, or NOT RUN and why

## Follow-ups
