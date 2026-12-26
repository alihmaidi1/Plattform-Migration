import { afterEach, expect, it, vi } from "vitest";
import type { Outcome } from "../../src/cli/outcome.js";
import { showOutcome } from "../../src/cli/show-outcome.js";
import type { Problem } from "../../src/engine/index.js";

const problem: Problem = {
  what: "the folder does not exist.",
  values: ["C:\\work\\100% shop"],
  next: "Check the path and run the command again.",
};
const PROBLEM_TEXT =
  "Error: the folder does not exist.\n  C:\\work\\100% shop\n\nCheck the path and run the command again.";

afterEach(() => {
  vi.restoreAllMocks();
});

it("prints a result on standard output and ends with 0", () => {
  expect(show({ kind: "success", text: "Routes: 12" })).toEqual({
    code: 0,
    output: ["Routes: 12"],
    errors: [],
  });
});

it.each([
  ["problem", 1],
  ["wrong-command", 2],
] as const)("prints a %s on standard error and ends with %i", (kind, code) => {
  expect(show({ kind, problem })).toEqual({ code, output: [], errors: [PROBLEM_TEXT] });
});

it("prints every value on its own line", () => {
  const { errors } = show({ kind: "problem", problem: { ...problem, values: ["./a", "./b"] } });

  expect(errors).toEqual([
    "Error: the folder does not exist.\n  ./a\n  ./b\n\nCheck the path and run the command again.",
  ]);
});

it("prints the next step right below the problem when there is no value", () => {
  const { errors } = show({ kind: "problem", problem: { ...problem, values: [] } });

  expect(errors).toEqual([
    "Error: the folder does not exist.\nCheck the path and run the command again.",
  ]);
});

it("says what happened to the files after a stop and ends with 130", () => {
  expect(show({ kind: "stopped", filesNote: "Nothing was written." })).toEqual({
    code: 130,
    output: [],
    errors: ["Stopped. Nothing was written."],
  });
});

it("has no type for a problem without a next step", () => {
  // `npm run typecheck` fails here as soon as `next` may be left out.
  // @ts-expect-error -- `next` is missing on purpose.
  const incomplete: Problem = { what: "the folder does not exist.", values: ["./shpo"] };

  expect(incomplete).not.toHaveProperty("next");
});

function show(outcome: Outcome) {
  const output = vi.spyOn(console, "log").mockReturnValue();
  const errors = vi.spyOn(console, "error").mockReturnValue();
  const code = showOutcome(outcome);
  return { code, output: output.mock.calls.flat(), errors: errors.mock.calls.flat() };
}
