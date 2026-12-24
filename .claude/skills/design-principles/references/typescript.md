# Patterns for TypeScript and for the engine

## Result

**Problem:** a failure is a normal outcome, and the caller must not forget it.

```ts
type Result<T> = { ok: true; value: T } | { ok: false; problem: string };

export function readStatus(text: string): Result<number> {
  const status = Number(text);
  return Number.isInteger(status) && status >= 200 && status <= 599
    ? { ok: true, value: status }
    : { ok: false, problem: `${text} is not a status with a body` };
}

const status = readStatus("503");
// `status.value` does not compile before this check.
export const line = status.ok ? `Status ${String(status.value)}` : status.problem;
```

- **Here:** all of `analysis/routes/`. Rule 8 of `clean-code` has the details.
- **Not when:** nobody can do anything about the failure. Throw.

## Discriminated Union

**Problem:** a value has several kinds, each with its own data.

```ts
type Usage = { kind: "app-created" } | { kind: "app-call"; method: string };

export function describe(usage: Usage): string {
  switch (usage.kind) {
    case "app-created":
      return "creates the app";
    case "app-call":
      return `calls app.${usage.method}()`;
  }
}
```

- **Here:** `ExpressUsage`. The linter reports a `switch` that misses a kind.
- **Not when:** the kinds share all their data. A field with a literal union is enough.

## Parse at the Edge

**Problem:** data from outside may have any shape, and checks spread through the code.

```ts
interface Settings {
  port: number;
}

/** After this line, the type is true. Nobody checks again. */
export function parseSettings(text: string): Settings {
  const data: unknown = JSON.parse(text);
  if (typeof data === "object" && data !== null && "port" in data) {
    if (typeof data.port === "number") return { port: data.port };
  }
  throw new Error("The settings need a number for port.");
}
```

- **Here:** "Types carry the rules" in `clean-code`. V0.4 adds JSON Schema and Ajv for models.
- **Not when:** the value was made by our own code. Its type is already true.

## Pipeline

**Problem:** a large job has clear steps, each with an input and an output.

```ts
const read = (source: string) => source.split("\n").filter((line) => line.startsWith("/"));
const generate = (paths: string[]) => paths.map((path) => `[HttpGet("${path}")]`);
const print = (lines: string[]) => lines.join("\n");

export function convert(source: string): string {
  const paths = read(source);
  const lines = generate(paths);
  return print(lines);
}
```

- **Here:** `analyzeProject` and `convert`. Rule 6 of `clean-code` says how such a function
  reads.
- **Not when:** a later step has to change an earlier result. Then the steps are cut wrongly.

## Functional Core

**Problem:** logic that reads and writes files is slow and hard to test.

```ts
/** Core: all decisions, no effects. Tests call it with plain values. */
export function findConflicts(wanted: readonly string[], existing: ReadonlySet<string>): string[] {
  return wanted.filter((path) => existing.has(path));
}

/** Shell: effects, almost no decisions. */
export function save(
  wanted: readonly string[],
  disk: { list(): string[]; write(path: string): void },
): string[] {
  const conflicts = findConflicts(wanted, new Set(disk.list()));
  if (conflicts.length === 0) wanted.forEach((path) => { disk.write(path); });
  return conflicts;
}
```

- **Here:** `src/generation/` is core and `src/cli/` is shell (rule 5 of `clean-code`).
- **Not when:** the whole job is one effect, such as copying a file.

## Registry

**Problem:** the same list of cases is repeated in several places.

```ts
interface HttpMethod {
  attribute: string;
  action: string;
  hasBody: boolean;
}

/** A new method is one new line, and each user reads the column that it needs. */
const METHODS = {
  get: { attribute: "HttpGet", action: "Get", hasBody: false },
  post: { attribute: "HttpPost", action: "Create", hasBody: true },
} as const satisfies Record<string, HttpMethod>;

export type MethodName = keyof typeof METHODS;
export const writeAttribute = (method: MethodName, path: string) =>
  `[${METHODS[method].attribute}("${path}")]`;
```

- **Here:** `HTTP_METHODS` in `src/models/`, a plain list. Each side keeps its own columns: the C# names belong
  to `generation/`, where `nameMethod` derives them.
- **Not when:** the cases need different logic and not different values. Use a `switch`.

A registry that parts add themselves to while the program runs is a plugin system. Section 16
places that later.

## Specification

**Problem:** conditions are combined in different ways, and should have names.

```ts
type Spec<T> = (value: T) => boolean;

const both = <T>(a: Spec<T>, b: Spec<T>): Spec<T> => (value) => a(value) && b(value);
const not = <T>(spec: Spec<T>): Spec<T> => (value) => !spec(value);

interface Route {
  path: string;
  status: number;
}

const isApi: Spec<Route> = ({ path }) => path.startsWith("/api/");
const isError: Spec<Route> = ({ status }) => status >= 400;

export const workingApi = [{ path: "/api/a", status: 200 }].filter(both(isApi, not(isError)));
```

- **Here:** a plain form, such as `allowsBody`. V0.8 needs it to match rules.
- **Not when:** the condition is used once. A named function with `&&` is clearer.

## Null Object

**Problem:** something optional is missing, and every user has to ask for it.

```ts
interface Assistant {
  suggest(question: string): string[];
}

/** Does nothing, correctly. */
const noAssistant: Assistant = { suggest: () => [] };

export function explain(question: string, assistant: Assistant = noAssistant): string {
  return assistant.suggest(question)[0] ?? "Unresolved";
}
```

- **Here:** `() => true` for code that may affect every path. V1.0 has to work without an AI
  provider.
- **Not when:** the user should know that something is missing. Silence is a bug here.

## Branded Type

**Problem:** two values have the same type but must not be mixed.

```ts
type NormalPath = string & { readonly __brand: "NormalPath" };

/** The only way to get one. */
function normalize(path: string): NormalPath {
  return path.toLowerCase().replace(/\/$/, "") as NormalPath;
}

export const isSame = (a: NormalPath, b: NormalPath) => a === b;
export const same = isSame(normalize("/A/"), normalize("/a"));
```

- **Here:** not used. `normalizePath` returns a plain `string`.
- **Not when:** no such mix-up is likely. It also needs an `as`, which the linter reports in
  `src/`, so it needs a decision first.

## Dependency Injection

**Problem:** a part uses something that a test or another caller wants to replace.

```ts
/** The clock comes in as an argument. A test passes a fixed one. */
export function writeHeader(name: string, now: () => Date): string {
  return `${name} ${String(now().getUTCFullYear())}`;
}

export const header = writeHeader("Report", () => new Date());
```

- **Here:** function arguments, such as `checker`. No container (`engine-architecture`).
- **In the generated code:** ASP.NET Core has a container. See `dotnet.md`.
- **Not when:** nothing replaces the part. Import it.

## Memoization

**Problem:** the same expensive question is asked many times.

```ts
export function memoize<Key, Value>(compute: (key: Key) => Value): (key: Key) => Value {
  const known = new Map<Key, Value>();
  return (key) => {
    if (known.has(key)) return known.get(key) as Value;
    const value = compute(key);
    known.set(key, value);
    return value;
  };
}
```

- **Here:** not used. The compiler keeps its own answers.
- **Not when:** nobody measured the time, or the answer can change. Use a `WeakMap` when the
  keys are nodes, so that they can be freed.

## Lazy Sequence

**Problem:** a list is long or endless, and only its start is needed.

```ts
function* freeNames(name: string): Generator<string> {
  yield name;
  for (let number = 2; ; number += 1) yield `${name}${String(number)}`;
}

export function findFreeName(name: string, taken: ReadonlySet<string>): string {
  for (const candidate of freeNames(name)) if (!taken.has(candidate)) return candidate;
  throw new Error("The sequence never ends.");
}
```

- **Here:** `findFreeName` uses a plain `for` loop for this, which is shorter.
- **Not when:** the whole list is needed anyway.

## Two Phases

**Problem:** a decision about one item depends on all the others.

```ts
/** First collect, then decide. One pass would miss a second app that comes later. */
export function convertable(files: { apps: number; routes: string[] }[]): string[] {
  const appCount = files.reduce((sum, { apps }) => sum + apps, 0);
  return appCount === 1 ? files.flatMap(({ routes }) => routes) : [];
}
```

- **Here:** `scanProject`, then `collectRoutes`. Compilers work in the same way.
- **Not when:** each item can be decided alone.

## Retry

**Problem:** a call fails now and then for a reason that passes, such as a network.

```ts
export async function retry<T>(call: () => Promise<T>, attempts: number, wait: number): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call();
    } catch (error) {
      if (attempt >= attempts) throw error;
      // Waits longer each time: wait, 2 x wait, 4 x wait.
      await new Promise((resolve) => setTimeout(resolve, wait * 2 ** (attempt - 1)));
    }
  }
}
```

- **Here:** only the tests, which wait until a server answers. V1.0 needs limits for an AI
  provider.
- **Not when:** the failure will come again, such as a wrong argument, or when doing it twice
  does harm. See Idempotency Key in `dotnet.md`.
