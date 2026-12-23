// Module boundaries from .claude/skills/engine-architecture/SKILL.md.

/** @type {import("dependency-cruiser").IConfiguration} */
export default {
  forbidden: [
    {
      name: "models-import-nothing",
      comment: "Models are plain data. They import nothing outside src/models/.",
      severity: "error",
      from: { path: "^src/models/" },
      to: { pathNot: "^src/models/" },
    },
    {
      name: "analysis-imports-only-models",
      severity: "error",
      from: { path: "^src/analysis/" },
      to: { path: "^src/", pathNot: "^src/(analysis|models)/" },
    },
    {
      name: "generation-imports-only-models",
      severity: "error",
      from: { path: "^src/generation/" },
      to: { path: "^src/", pathNot: "^src/(generation|models)/" },
    },
    {
      name: "folders-have-one-door",
      comment: "Import a folder through its index.ts. Only files in the same folder see its parts.",
      severity: "error",
      from: { path: "^(src/.+)/[^/]+$" },
      to: { path: "^src/", pathNot: ["^$1/[^/]+$", "/index\\.ts$"] },
    },
    {
      name: "tests-use-the-door",
      comment: "src/cli/index.ts starts the program, so tests import program.ts instead.",
      severity: "error",
      from: { path: "^tests/" },
      to: { path: "^src/", pathNot: ["/index\\.ts$", "^src/cli/program\\.ts$"] },
    },
    {
      name: "disk-only-in-cli-and-project",
      comment: "ESLint also stops src/analysis/ from writing: the source project is read only.",
      severity: "error",
      // source-project.ts moves into project/ when src/analysis/ gets its folders.
      from: { path: "^src/", pathNot: "^src/(cli/|analysis/(project/|source-project\\.ts$))" },
      to: { path: "^(node:)?fs(/promises)?$" },
    },
    {
      name: "typescript-only-in-analysis",
      comment: "D-003: a later move to another compiler API stays in one folder.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/analysis/" },
      to: { path: "(^|/)node_modules/typescript/" },
    },
    {
      name: "commander-only-in-cli",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/cli/" },
      to: { path: "(^|/)node_modules/commander/" },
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
      to: { path: "^(tests|fixtures)/" },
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
  },
};
