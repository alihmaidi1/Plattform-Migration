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
      name: "inner-folders-are-private",
      comment: "Another module uses src/analysis/index.ts, not src/analysis/routes/index.ts.",
      severity: "error",
      from: { path: "^src/([^/]+)/" },
      to: { path: "^src/[^/]+/.+/", pathNot: "^src/$1/" },
    },
    {
      name: "analysis-base-folders-stand-alone",
      severity: "error",
      from: { path: "^src/analysis/(comments|problems|project|syntax)/" },
      to: { path: "^src/analysis/", pathNot: "^src/analysis/$1/" },
    },
    {
      name: "lists-use-only-base-folders",
      severity: "error",
      from: { path: "^src/analysis/lists/" },
      to: {
        path: "^src/analysis/",
        pathNot: "^src/analysis/(comments|express|lists|problems|project|syntax)/",
      },
    },
    {
      name: "express-uses-only-problems",
      severity: "error",
      from: { path: "^src/analysis/express/" },
      to: { path: "^src/analysis/", pathNot: "^src/analysis/(express|problems)/" },
    },
    {
      name: "cli-errors-stand-alone",
      severity: "error",
      from: { path: "^src/cli/errors/" },
      to: { path: "^src/", pathNot: "^src/cli/errors/" },
    },
    {
      name: "cli-files-use-only-errors",
      severity: "error",
      from: { path: "^src/cli/files/" },
      to: { path: "^src/cli/", pathNot: "^src/cli/(errors|files)/" },
    },
    {
      name: "tests-use-the-door",
      comment: "src/cli/index.ts starts the program, so tests import program.ts instead.",
      severity: "error",
      from: { path: "^tests/" },
      to: { path: "^src/", pathNot: ["^src/(?!cli/)[^/]+/index\\.ts$", "^src/cli/program\\.ts$"] },
    },
    {
      name: "disk-only-in-fixed-folders",
      comment: "ESLint also stops src/analysis/ from writing: the source project is read only.",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/(cli|analysis/project|generation/templates)/" },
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
