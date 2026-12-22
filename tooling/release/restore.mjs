// Puts a checkout back at its last commit after a release that stopped, whatever was changed, staged or created.
// tooling/release/release.mjs calls it only on a tree that was clean when it started. git clean without -x leaves the
// ignored built files alone. Returns whether the tree is clean again, so the release never claims a restore that failed.
import { execFileSync } from "node:child_process";

export function restore(root) {
  const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", stdio: "pipe" }).trim();
  try {
    git("reset", "-q", "--hard");
    git("clean", "-fdq");
    return !git("status", "--porcelain");
  } catch { return false; }
}
