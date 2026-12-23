import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { analyzeProject } from "../../src/analysis/analyze-project.js";

/** Analyzes a project that holds the given files, by relative path. */
export function analyzeFiles(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "migration-analysis-"));
  try {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    }
    return analyzeProject(root);
  } finally {
    rmSync(root, { recursive: true });
  }
}

/** Analyzes statements that follow `const app = express();`, so the first one is on line 3. */
export function analyzeApp(statements: string) {
  return analyzeFiles({
    "app.ts": `import express from "express";\nconst app = express();\n${statements}`,
  });
}

/** The diagnostics as short text, such as `duplicate-route app.ts:4`. */
export function summarize({ diagnostics }: ReturnType<typeof analyzeProject>) {
  return diagnostics.map(({ code, source }) => `${code} ${source.file}:${String(source.line)}`);
}
