# Structural patterns

They put parts together without making them depend on each other's details.

## Adapter

**Problem:** something useful has another shape than the one we work with.

```ts
/** The shape that the engine works with. */
interface Table {
  name: string;
  columns: string[];
}

/** The shape that a library gives. */
interface LibraryModel {
  dbName: string | null;
  name: string;
  fields: { name: string; kind: string }[];
}

/** The only place that knows the library. */
export function toTable({ dbName, name, fields }: LibraryModel): Table {
  return {
    name: dbName ?? name,
    columns: fields.filter(({ kind }) => kind === "scalar").map((field) => field.name),
  };
}
```

- **Here:** `buildReport` turns nodes of the compiler into plain routes and lines. V0.6 needs
  the same for Prisma, and V1.1 for an AI provider.
- **Not when:** the shapes are the same. A copy of each field only adds a place to forget one.

## Bridge

**Problem:** two things vary on their own, and a class for each combination would be too many.

```ts
interface Output {
  heading(text: string): string;
  item(text: string): string;
}

const plain: Output = { heading: (text) => `${text}:\n`, item: (text) => `  ${text}\n` };
const markdown: Output = { heading: (text) => `## ${text}\n`, item: (text) => `- ${text}\n` };

/** The kind of report and the kind of output vary on their own: 2 + 2 parts, not 2 x 2. */
const writeRoutes = (output: Output, routes: string[]) =>
  output.heading("Converted") + routes.map((route) => output.item(route)).join("");
const writeProblems = (output: Output, problems: string[]) =>
  output.heading("Not converted") + problems.map((problem) => output.item(problem)).join("");

export const report = writeRoutes(plain, ["GET /a"]) + writeProblems(markdown, ["app.ts:3"]);
```

- **Here:** not used. The report has one form.
- **Not when:** only one side varies. That is Strategy.

## Composite

**Problem:** a single thing and a group of things should be handled alike.

```ts
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** The same function for one value and for values inside values. */
export function measureDepth(value: Json): number {
  if (value === null || typeof value !== "object") return 0;
  return 1 + Math.max(0, ...Object.values(value).map(measureDepth));
}
```

- **Here:** `JsonValue` in `src/models/`, with `writeValue` and `measureDepth`. A syntax tree is
  one too.
- **Not when:** the nesting has a fixed depth. Two plain types are clearer.

## Decorator

**Problem:** add something around a part without changing it, with the same shape outside.

```ts
type Read = (path: string) => string;

/** Does the same as `read`, and names the file when it fails. */
export function namingTheFile(read: Read): Read {
  return (path) => {
    try {
      return read(path);
    } catch (cause) {
      throw new Error(`Reading ${path} failed.`, { cause });
    }
  };
}
```

- **Here:** the compiler host in `load-project.ts` is wrapped in this way.
- **In the generated code:** middleware wraps the next step. See `dotnet.md`.
- **Not when:** several layers hide where something happens. Call the steps one after the
  other.

The `@name` syntax of TypeScript has the same name, but it is a language feature.

## Facade

**Problem:** users of a part should not know its inner files.

```ts
const load = (folder: string) => [`${folder}/app.ts`];
const scan = (files: string[]) => files.map((file) => ({ file, routes: ["/hello"] }));
const report = (scans: { routes: string[] }[]) => scans.flatMap(({ routes }) => routes);

/** The door. Nobody outside calls load, scan or report. */
export function analyzeProject(folder: string): string[] {
  return report(scan(load(folder)));
}
```

- **Here:** every folder, through its `index.ts` (rule 3 of `clean-code`).
- **Not when:** it only repeats the functions of one file.

## Flyweight

**Problem:** very many equal objects use too much memory.

```ts
interface Position {
  file: string;
  line: number;
}

const files = new Map<string, string>();

/** Keeps one copy of each file name, however many positions use it. */
export function createPosition(file: string, line: number): Position {
  const shared = files.get(file) ?? file;
  files.set(file, shared);
  return { file: shared, line };
}
```

- **Here:** not used. Projects are small, and the compiler shares its own objects.
- **Not when:** nobody measured the memory. The shared map is state that never empties.

## Proxy

**Problem:** control the access to something, for example load it late, keep the answer or
forbid a call, while it looks the same.

```ts
interface Files {
  read(path: string): string;
  write(path: string, content: string): void;
}

/** Looks like Files, but the source project stays read only. */
export function protectSource(files: Files, source: string): Files {
  return {
    read: (path) => files.read(path),
    write(path, content) {
      if (path.startsWith(`${source}/`)) throw new Error(`The source is read only: ${path}`);
      files.write(path, content);
    },
  };
}
```

- **Here:** not used. The rule is enforced earlier: only `src/cli/` may write, and it checks
  the folders first.
- **In the generated code:** Entity Framework can load related data late through proxies.
- **Not when:** a check in one place is enough. A Decorator adds something; a Proxy decides
  whether the call goes through.
