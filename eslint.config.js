import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  // Fixtures are sample input and output, not code of the engine.
  globalIgnores(["dist/", "coverage/", "fixtures/", "templates/"]),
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
      // Room for a flat chain of ts.is* guards, not for nested logic.
      complexity: ["error", 15],
      "max-depth": ["error", 3],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 4],
      // A type guard checks the value. `as` only claims a type.
      "@typescript-eslint/no-unsafe-type-assertion": "error",
    },
  },
  {
    // Only the CLI prints, ends the process or writes to disk.
    files: ["src/**/*.ts"],
    ignores: ["src/cli/**"],
    rules: {
      "no-console": "error",
      "no-restricted-globals": ["error", "process"],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "node:fs",
              allowImportNames: ["existsSync", "readdirSync", "readFileSync", "statSync"],
              message: "Only src/cli/ writes to disk.",
            },
            ...["fs", "fs/promises", "node:fs/promises"].map((name) => ({
              name,
              message: "Use the read functions of node:fs. Only src/cli/ writes to disk.",
            })),
            ...["process", "node:process"].map((name) => ({
              name,
              message: "Only src/cli/ uses the process.",
            })),
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: { globals: { console: "readonly", process: "readonly" } },
  },
);
