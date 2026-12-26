// Prints the text of a GitHub release: the entry of one version in CHANGELOG.md.
// Usage: node .github/scripts/release-notes.mjs <version> <owner/repository>
import { readFileSync } from "node:fs";

const [version, repository] = process.argv.slice(2);
if (!version || !repository) throw new Error("Usage: release-notes.mjs <version> <repository>");

const changelog = readFileSync("CHANGELOG.md", "utf8");
const entry = changelog.split(/^## /m).find((text) => text.startsWith(`${version} - `));
if (!entry) throw new Error(`CHANGELOG.md has no entry for ${version}`);

const [, ...lines] = entry.split("\n");
const files = `https://github.com/${repository}/blob/fmigration-v${version}/`;
console.log(joinLines(lines.join("\n")).replaceAll("](docs/", `](${files}docs/`).trim());

/** GitHub shows each line break of a release, so a paragraph has to be one line. Code stays. */
function joinLines(text) {
  return text
    .split(/(^```.*?^```$)/ms)
    .map((part) => (part.startsWith("```") ? part : part.replace(/(\S)\n *(?![\s\-|#])/g, "$1 ")))
    .join("");
}
