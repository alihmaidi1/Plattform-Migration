import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// "Expression" is a word of every language, so only "express" on its own counts.
const FRAMEWORKS = "/express(?!i)|asp\\.?net|prisma|entity\\s?framework|mediatr|fastapi|nestjs/i";
// Words of the projects that the tool is tried on (D-044).
const TRIAL_PROJECTS = "/article|slug|realworld/i";

const tooClose = "The tool must not lean on a project that it is tried on (D-044).";
const notShared =
  "Shared rules do not name a framework or library. Put this in its own layer (D-042).";

export default defineConfig(
  globalIgnores(["dist/", "coverage/"]),
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  js.configs.recommended,
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
    },
  },
  {
    files: ["src/**/*.ts"],
    rules: {
      complexity: ["error", 15],
      "max-depth": ["error", 3],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 4],
      // A type guard checks the value. `as` only claims a type.
      "@typescript-eslint/no-unsafe-type-assertion": "error",
      "no-restricted-syntax": ["error", ...refuseWords(TRIAL_PROJECTS, tooClose)],
      // The source project is read only, and no release writes files yet.
      "no-restricted-imports": ["error", { paths: refuseWriting() }],
    },
  },
  {
    files: ["src/rules/shared/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...refuseWords(TRIAL_PROJECTS, tooClose),
        ...refuseWords(FRAMEWORKS, notShared),
      ],
    },
  },
  {
    // Only the command line prints and ends the process.
    files: ["src/**/*.ts"],
    ignores: ["src/cli/**"],
    rules: {
      "no-console": "error",
      "no-restricted-globals": ["error", "process"],
      "no-restricted-imports": ["error", { paths: [...refuseWriting(), ...refuseProcess()] }],
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
);

/** Finds the words in names and texts of the code. Comments may use them. */
function refuseWords(words, message) {
  return [
    `Identifier[name=${words}]`,
    `Literal[value=${words}]`,
    `TemplateElement[value.raw=${words}]`,
  ].map((selector) => ({ selector, message }));
}

function refuseWriting() {
  const message = "Use the read functions of node:fs. Nothing writes to the disk yet.";
  const allowImportNames = ["existsSync", "readdirSync", "readFileSync", "statSync"];
  return [
    { name: "node:fs", allowImportNames, message },
    ...["fs", "fs/promises", "node:fs/promises"].map((name) => ({ name, message })),
  ];
}

function refuseProcess() {
  const message = "Only src/cli/ uses the process.";
  return ["process", "node:process"].map((name) => ({ name, message }));
}
