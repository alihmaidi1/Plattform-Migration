import type ts from "typescript";
import { type ProjectPart, sortBySource } from "../../models/index.js";
import { locate, type SourceProject } from "../project/index.js";
import type { CodePart } from "./code-part.js";
import { findRunningFiles } from "./find-running-files.js";
import { findUsedParts } from "./find-used-parts.js";
import { describeWholeFile, type SplitContext, splitFile } from "./split-file.js";

/** Lists every part of the project, and whether the app uses it. */
export function listParts(appFile: ts.SourceFile, context: SplitContext): ProjectPart[] {
  const { project } = context;
  const running = findRunningFiles(appFile, project);
  const parts = project.files
    .filter((file) => running.has(file))
    .flatMap((file) => splitFile(file, context));
  const used = findUsedParts(parts, running, project);
  const unusedFiles = project.files.filter(
    (file) => !running.has(file) && splitFile(file, context).length > 0,
  );
  return sortBySource([
    ...parts.map((part) => {
      const use = used.has(part) ? "used" : "unused";
      return buildPart(part, part.isBuiltIn ? "built-in" : use, project);
    }),
    ...unusedFiles.map((file) => buildPart(describeWholeFile(file), "unused", project)),
  ]);
}

function buildPart(
  { kind, name, node }: CodePart,
  use: ProjectPart["use"],
  { root }: SourceProject,
): ProjectPart {
  const file = node.getSourceFile();
  return {
    kind,
    name,
    source: kind === "file" ? locate(file, 0, root) : locate(file, node.getStart(), root),
    lastLine: locate(file, node.end, root).line,
    use,
  };
}
