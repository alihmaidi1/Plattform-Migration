// The layers from .claude/skills/engine-architecture/SKILL.md (D-042).
// tests/architecture/imports.test.ts proves that each rule refuses what it should.

/** A layer is src/cli, src/engine, or one folder of src/rules. */
const LAYER = "(?:rules/[^/]+|(?!rules/)[^/]+)";
const IN_A_LAYER = "^src/(cli|engine|rules/[^/]+)/";

/** @type {import("dependency-cruiser").IConfiguration} */
export default {
  forbidden: [
    {
      name: "code-stands-in-a-layer",
      comment: "A file next to the layers would be a way around the rules below.",
      severity: "error",
      from: { path: "^src/", pathNot: IN_A_LAYER },
      to: { path: "." },
    },
    {
      name: "only-layers-are-used",
      severity: "error",
      from: {},
      to: { path: "^src/", pathNot: IN_A_LAYER },
    },
    {
      name: "cli-uses-only-the-engine",
      comment: "The command line has no logic. It gives the engine a request and shows the answer.",
      severity: "error",
      from: { path: "^src/cli/" },
      to: { path: "^src/", pathNot: "^src/(cli|engine)/" },
    },
    {
      name: "nothing-uses-the-cli",
      comment: "The engine works without a command line, so it can get another surface one day.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/cli/" },
      to: { path: "^src/cli/" },
    },
    {
      name: "shared-rules-stand-alone",
      severity: "error",
      from: { path: "^src/rules/shared/" },
      to: { path: "^src/", pathNot: "^src/rules/shared/" },
    },
    {
      name: "frameworks-do-not-know-each-other",
      comment: "The rules of a framework may use the shared rules, and nothing else of src/.",
      severity: "error",
      from: { path: "^src/rules/([^/]+)/", pathNot: "^src/rules/shared/" },
      to: { path: "^src/", pathNot: "^src/rules/($1|shared)/" },
    },
    {
      name: "folders-have-one-door",
      comment: "Import a folder through its index.ts. Only files in the same folder see its parts.",
      severity: "error",
      from: { path: "^(src/.+)/[^/]+$" },
      to: { path: "^src/", pathNot: ["^$1/[^/]+$", "/index\\.ts$"] },
    },
    {
      name: "inner-folders-are-private",
      comment: "Another layer uses src/engine/index.ts, not the index.ts of a folder inside it.",
      severity: "error",
      from: { path: `^src/(${LAYER})/` },
      to: { path: `^src/${LAYER}/.+/`, pathNot: "^src/$1/" },
    },
    {
      name: "rules-do-not-use-the-disk",
      comment: "A rule gets data and returns a result.",
      severity: "error",
      from: { path: "^src/rules/" },
      to: { path: "^(node:)?fs(/promises)?$" },
    },
    {
      name: "src-uses-only-runtime-dependencies",
      comment: "A package that src/ imports belongs in dependencies, not devDependencies.",
      severity: "error",
      from: { path: "^src/" },
      to: { dependencyTypes: ["npm-dev", "npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "src-does-not-import-tests",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^tests/" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Also checks type-only imports, which disappear when compiled.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "node", "default", "types"],
    },
  },
};
