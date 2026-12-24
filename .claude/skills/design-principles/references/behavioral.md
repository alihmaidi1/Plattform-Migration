# Behavioral patterns

They describe who decides what, and how parts talk to each other.

## Chain of Responsibility

**Problem:** several handlers may answer, and the first one that can should do it.

```ts
type Reader = (text: string) => number | undefined;

const readHex: Reader = (text) => (/^0x[\da-f]+$/i.test(text) ? Number(text) : undefined);
const readDecimal: Reader = (text) => (/^\d+$/.test(text) ? Number(text) : undefined);

export function readNumber(text: string, readers: readonly Reader[] = [readHex, readDecimal]) {
  for (const read of readers) {
    const value = read(text);
    if (value !== undefined) return value;
  }
  return undefined;
}
```

- **Here:** `readValue` is a fixed chain of `if` with early returns, which is easier to read.
  Express runs its own handlers in this way, which is why earlier code affects a route (D-011).
- **Not when:** the handlers are known and few. Write the `if` chain. A list of rules from a
  file (V0.8) is a reason for this form.

## Command

**Problem:** an action should be a value, so that it can be listed, checked, delayed or undone.

```ts
type Action = { kind: "create"; path: string; content: string } | { kind: "keep"; path: string };

/** Decides, and changes nothing. */
export function plan(wanted: Map<string, string>, existing: Set<string>): Action[] {
  return [...wanted].map(([path, content]) =>
    existing.has(path) ? { kind: "keep", path } : { kind: "create", path, content },
  );
}

/** Carries out what was decided. */
export function run(actions: readonly Action[], write: (path: string, text: string) => void) {
  for (const action of actions) if (action.kind === "create") write(action.path, action.content);
}
```

- **Here:** `GeneratedFile[]` is a list of such actions. Generation returns it and the CLI
  carries it out, after it looked for conflicts. A dry run (section 7.9) needs nothing more.
- **Not when:** the action runs at once and nobody looks at it. Call the function.

## Interpreter

**Problem:** rules are written in a small language, and the program carries them out.

```ts
type Rule =
  | { op: "atLeast"; field: string; value: number }
  | { op: "all"; rules: Rule[] }
  | { op: "not"; rule: Rule };

export function holds(rule: Rule, facts: Record<string, number>): boolean {
  switch (rule.op) {
    case "atLeast":
      return (facts[rule.field] ?? 0) >= rule.value;
    case "all":
      return rule.rules.every((inner) => holds(inner, facts));
    case "not":
      return !holds(rule.rule, facts);
  }
}
```

- **Here:** not used. V0.4 describes behavior as data, and V0.8 reads rules from files.
- **Not when:** only developers write the rules. Then TypeScript is the better language.

## Iterator

**Problem:** go through a structure without knowing how it is built.

```ts
interface Tree {
  name: string;
  children: Tree[];
}

/** Gives one node at a time. The caller may stop early. */
export function* walk(tree: Tree): Generator<Tree> {
  yield tree;
  for (const child of tree.children) yield* walk(child);
}

export function findNode(tree: Tree, name: string): Tree | undefined {
  for (const node of walk(tree)) if (node.name === name) return node;
  return undefined;
}
```

- **Here:** `findNodes` returns an array, which is simpler and fast enough.
- **Not when:** an array is small. `map` and `filter` say more.

## Mediator

**Problem:** many parts talk to each other, and each one knows all the others.

```ts
type Handler = (payload: string) => string;

/** The parts know only the mediator. */
export class Mediator {
  readonly #handlers = new Map<string, Handler>();

  register(request: string, handler: Handler): void {
    this.#handlers.set(request, handler);
  }

  send(request: string, payload: string): string {
    const handler = this.#handlers.get(request);
    if (!handler) throw new Error(`Nobody handles ${request}`);
    return handler(payload);
  }
}
```

- **Here:** `convert.ts` has this role in a plain form: it calls analysis, generation and
  writing, and none of them knows the others.
- **In the generated code:** see CQRS and Mediator in `dotnet.md`.
- **Not when:** a direct call is possible. "Go to definition" then stops working for nothing.

## Memento

**Problem:** save a state and return to it later, without showing its details to others.

```ts
interface Checkpoint {
  readonly version: 1;
  readonly done: readonly string[];
}

/** The state as text, for example for a file. */
export const save = (done: readonly string[]): string =>
  JSON.stringify({ version: 1, done } satisfies Checkpoint);

export function restore(text: string): readonly string[] {
  const data: unknown = JSON.parse(text);
  if (typeof data !== "object" || data === null || !("done" in data) || !Array.isArray(data.done)) {
    throw new Error("This is not a checkpoint.");
  }
  return data.done.map(String);
}
```

- **Here:** not used. Continuing an interrupted migration (section 14) comes with V1.0.
- **Not when:** the work can simply run again, as `convert` does today.

## Observer

**Problem:** several parts want to know that something happened, and the source should not
know them.

```ts
type Listener = (file: string) => void;

export class Progress {
  readonly #listeners = new Set<Listener>();

  /** Returns the function that ends the subscription. */
  subscribe(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  report(file: string): void {
    for (const listener of this.#listeners) listener(file);
  }
}
```

- **Here:** only what Node.js brings, such as `process.stdout.on("error", ...)`.
- **Not when:** there is one listener. Pass a function. Forgotten subscriptions keep objects
  in memory, and the order of the listeners must not matter.

## State

**Problem:** what an object may do depends on the state it is in.

```ts
type Migration =
  | { state: "planned" }
  | { state: "running"; startedAt: number }
  | { state: "approved"; by: string };

/** Each state holds only its own data, so an approved migration without a name cannot exist. */
export function approve(migration: Migration, by: string): Migration {
  switch (migration.state) {
    case "running":
      return { state: "approved", by };
    case "planned":
      throw new Error("Run the migration before approving it.");
    case "approved":
      throw new Error(`Already approved by ${migration.by}.`);
  }
}
```

- **Here:** not used. Steps with approval come in later releases (section 14).
- **Not when:** there are two states without data of their own. A `boolean` is enough.

The classic form has a class for each state. The union does the same, and the compiler checks
that no state is forgotten.

## Strategy

**Problem:** one step of a fixed procedure varies, and the caller chooses it.

```ts
interface Route {
  line: number;
}

/** The procedure is fixed. The reason varies. */
export function rejectRoutes(routes: readonly Route[], report: (route: Route) => string) {
  return routes.map(report);
}

export const problems = rejectRoutes([{ line: 3 }], ({ line }) => `line ${String(line)}: two apps`);
```

- **Here:** `mayAffect` of an `Interference`, which `findRouteTest` chooses.
- **Not when:** there is one way. A parameter that always has the same value is noise.

## Template Method

**Problem:** the steps are fixed, and some of them are filled in by others.

```ts
interface Steps<Model> {
  read(source: string): Model;
  write(model: Model): string;
}

/** The order is written once. In a class framework, `read` and `write` would be abstract. */
export function migrate<Model>(source: string, { read, write }: Steps<Model>): string {
  if (source.trim() === "") return "";
  return write(read(source));
}
```

- **Here:** `writeBlock` in `generation/csharp/` writes the braces and lets the caller write
  the items.
- **Not when:** the base class needs a subclass to understand it. Pass functions, as above.

`templates/aspnet/` holds text templates, which are something else.

## Visitor

**Problem:** a tree has fixed kinds of nodes, and new operations are added often.

```ts
type Expression =
  | { kind: "number"; value: number }
  | { kind: "add"; left: Expression; right: Expression };

/** An operation is one function. The nodes do not change. */
export function evaluate(node: Expression): number {
  switch (node.kind) {
    case "number":
      return node.value;
    case "add":
      return evaluate(node.left) + evaluate(node.right);
  }
}

export function print(node: Expression): string {
  switch (node.kind) {
    case "number":
      return String(node.value);
    case "add":
      return `(${print(node.left)} + ${print(node.right)})`;
  }
}
```

- **Here:** `findExpressUsages` visits the syntax tree with `ts.forEachChild`, and
  `classifyUsage` is the operation. See `typescript-ast`.
- **Not when:** the kinds change more often than the operations. Then keep the operations with
  each kind, in a table.

The classic form has `accept` and `visit...` methods. Languages without a checked `switch` need
them.
