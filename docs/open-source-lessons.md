# Lessons from open source projects

What this project took from others, what waits and what does not fit (D-013). The rules
themselves are in the skills. Read "Waits for a later release" when that release starts.

To add a project: read its architecture and contribution documents, then its core code and
the tools that check it. Try each idea on this engine before writing it down. Take ideas, not
code.

## ESLint

[eslint/eslint](https://github.com/eslint/eslint) at `ba07225` (version 10.17.0), read on
2026-12-23. It is close to this engine: it reads JavaScript as a syntax tree, looks for
patterns and reports them with their line.

### Taken

| Idea in ESLint | Where it is now |
| --- | --- |
| Shared helpers treat `a.b`, `a["b"]`, `a?.b` and TypeScript wrappers as one thing (`lib/rules/utils/ast-utils.js`) | The table of forms in `typescript-ast` |
| `RuleTester` checks the exact number of errors, not only that one exists | "Cases for every new pattern" in `migration-testing` |
| Every bug fix has a test that fails without it, and a tool shrinks the failing code | "Fixing a bug" in `migration-testing` |
| A fuzzer runs the rules on random code (`tools/eslint-fuzzer.js`) | "Random values" in `migration-testing` |
| Comments next to a check list the exact code that it is for (`lib/rules/no-dupe-keys.js`) | Rule 9 in `clean-code` |

### Already here

- Only the command line layer prints and sets the exit code, and the core does not touch
  the disk.
- Changes are data that one place applies. ESLint does this with fixes, this engine with
  `GeneratedFile`.
- Every problem has a fixed code, and its message is kept apart from the logic.

### Tried on this engine

- About 60 ways to write a route and its response: none was dropped without a report.
- 4,000 random JSON literals: 2,443 were converted, each equal to what JavaScript gives,
  and 1,557 were reported.
- An array nested 2,000 levels deep stops the run with a stack trace that does not name the
  source file. ESLint adds the file, line and rule to such an error.

### Waits for a later release

For V0.8, the rule engine:

- A rule has two parts: data that describes it (id, kind, messages, a schema for its
  options) and the function that does the work. Tools and documents read the data without
  running the rule.
- The options of a rule are checked against its schema before anything runs. The error
  names the rule and the wrong value.
- All rules are tested through one shared tester, which also rejects weak tests, such as a
  repeated case or a missing expected error.
- A command checks that every rule has code, a test, a document and an entry in the list.
- The id of a removed rule stays known and points to its replacement.
- Two changes to the same place are found in one central step, not by each rule.

### Left out

| In ESLint | Why not here |
| --- | --- |
| Rules that listen to events while the tree is walked | Built for hundreds of independent rules. Here the steps have an order and are easier to read as calls |
| Plugins and shared configurations | Section 16 of the specification covers extensions, and no part of V0.1 needs them |
| Files of 1,500 lines and more, such as `linter.js` | Against rules 1 and 6 of `clean-code` |
| Errors that rules throw or push into a shared report object | `Result` shows every failure in the type |
| Comments that switch a rule off | `clean-code` does not allow them in the engine |
| Caching, threads and loading rules on demand | No speed problem has been measured |
