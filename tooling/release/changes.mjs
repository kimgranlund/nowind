// The changelog entries the next release takes: one file per PR in changes/ (changes/README.md says how to write one).
// tooling/release/release.mjs folds them into CHANGELOG.md, and tooling/checks/repo.mjs holds each file to the shape.
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const CHANGES = "changes";

// The entry files, repository-relative, in name order.
export const changeFiles = (root) => existsSync(join(root, CHANGES)) ? readdirSync(join(root, CHANGES)).filter((n) => n !== "README.md" && !n.startsWith(".")).sort().map((n) => `${CHANGES}/${n}`) : [];

const read = (root, f) => readFileSync(join(root, f), "utf8");

// What is wrong with the entries, or with a CHANGELOG.md that still collects them.
export function changeErrors(root) {
  const errors = [];
  if (/^##[ \t].*\bunreleased\b/im.test(read(root, "CHANGELOG.md"))) errors.push(`CHANGELOG.md: has an Unreleased section, which every PR would edit. Fix: move its entries to a file of their own in ${CHANGES}/ (${CHANGES}/README.md).`);
  for (const f of changeFiles(root)) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.md$/.test(f.slice(CHANGES.length + 1))) { errors.push(`${f}: not an entry file's name. Fix: lower-case words joined with hyphens, then .md.`); continue; }
    if (!statSync(join(root, f)).isFile()) { errors.push(`${f}: a folder, not an entry file. Fix: move its entries to files of their own in ${CHANGES}/.`); continue; }
    const lines = read(root, f).split("\n");
    const odd = lines.findIndex((l, i) => l.trim() && !(l.startsWith("- **") || (i > 0 && l.startsWith("  "))));
    if (odd > -1) errors.push(`${f}: line ${odd + 1} isn't a changelog bullet. Fix: "- **What changed.** What it means for people.", with no heading (${CHANGES}/README.md).`);
    else if (!lines.some((l) => l.startsWith("- **"))) errors.push(`${f}: holds no entry. Fix: write one, or delete the file.`);
  }
  return errors;
}

// Puts every entry under a new "## version (date)" section, the newest, and deletes the entry files. It stops, with
// nothing written, on an entry of the wrong shape, since the bullets go into the notes as they are.
export function foldChanges(root, version, date) {
  const files = changeFiles(root), file = join(root, "CHANGELOG.md"), text = readFileSync(file, "utf8");
  if (!files.length) throw new Error(`${CHANGES}/ holds no entry`);
  const wrong = changeErrors(root);
  if (wrong.length) throw new Error(wrong.join("\n"));
  const at = text.search(/^## /m), top = at < 0 ? `${text.trimEnd()}\n\n` : text.slice(0, at);
  const bullets = files.map((f) => read(root, f).split("\n").filter((l) => l.trim()).join("\n")).join("\n");
  writeFileSync(file, `${top}## ${version} (${date})\n\n${bullets}\n${at < 0 ? "" : `\n${text.slice(at)}`}`);
  for (const f of files) rmSync(join(root, f));
}
