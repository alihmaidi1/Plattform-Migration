# Architecture patterns

They give a whole program or system its shape. Changing one later is expensive, so record the
choice in `docs/decisions.md`.

## What this engine is

Pipes and Filters outside, with a Functional Core. It is a command that reads, transforms and
writes, like a compiler:

```
source files -> analysis -> models -> generation -> files in memory -> cli writes
```

`engine-architecture` has the rules. The generated project is MVC without views, because it has
controllers (D-009).

## Inside one program

| Pattern | Problem | Shape | Not when |
| --- | --- | --- | --- |
| Layers | Screens, rules and storage are mixed | Each layer calls only the one below | Most calls only pass through |
| Hexagonal, or Ports and Adapters | The rules depend on a database or a framework | The core defines ports, and adapters outside implement them | There is little logic of its own |
| Clean Architecture | The same, with fixed rings | Dependencies point inward: entities, use cases, adapters, framework | The project is small. It brings many files and mappings |
| Vertical Slice | One feature is spread over all layers | A folder for each feature, with everything that it needs | Features share most of their rules |
| MVC | Input, display and data are mixed | The controller reads input, the model holds data, the view shows it | There is no user interface or HTTP |
| Pipes and Filters | A job has many steps of the same kind | Each step takes data and gives data | The steps need to talk to each other |
| Microkernel, or Plugins | Others extend the program | A small core with registered extensions | Only this team extends it. For us, section 16 and later |
| Modular Monolith | One program grows, and its parts mix | Modules with a door each, in one deployment | The program is small |

### Hexagonal in a few lines

```ts
/** Port: what the core needs, in its own words. */
interface RouteStore {
  save(path: string): void;
}

/** Core: knows the port and no adapter. */
export function register(path: string, store: RouteStore): void {
  if (!path.startsWith("/")) throw new Error(`Not a path: ${path}`);
  store.save(path);
}

/** Adapter: knows the outside world. */
export function createMemoryStore(): RouteStore & { paths: string[] } {
  const paths: string[] = [];
  return { paths, save: (path) => paths.push(path) };
}
```

In this engine, `src/models/` has the role of the port: plain data instead of an interface.

### Vertical Slice in folders

```
Layers                          Slices
Controllers/OrdersController    Orders/PlaceOrder.cs
Services/OrderService           Orders/CancelOrder.cs
Repositories/OrderRepository    Students/RenameStudent.cs
```

Our work is cut in the same way, by source pattern and not by layer (`feature-slice`). The
code is cut by layers, because analysis and generation must not know each other.

## Between several programs

None of these concerns a command line tool. They matter when a source project uses them, since
the engine then has to recognize or report them.

| Pattern | Problem | Shape | Not when |
| --- | --- | --- | --- |
| Microservices | Teams block each other in one program | Small services, each with its own data and deployment | One team. The network adds failures that did not exist |
| API Gateway | Clients would have to know every service | One entry that forwards, checks access and limits | There is one service |
| Backend for Frontend | Phone and web need different answers | A small backend for each kind of client | The clients need the same |
| Event-Driven | Services wait for each other | They publish events and react to them | The caller needs the answer now |
| Event Sourcing | The history matters as much as the state | Store each change, and compute the state from them | Nobody asks for the history |
| Saga | A process spans services without a shared transaction | Each step has a step that undoes it | One database can hold the transaction |
| Anti-Corruption Layer | A foreign model would spread through ours | A translation at the border, as a group of Adapters | Both models mean the same |
| Strangler Fig | A system is too large to replace at once | New parts take over route by route, behind one entry | The system is small enough for one step |

### Event Sourcing in a few lines

```ts
type Event = { kind: "deposited"; amount: number } | { kind: "withdrawn"; amount: number };

/** The state is never stored. It is always computed. */
export function computeBalance(events: readonly Event[]): number {
  return events.reduce(
    (sum, { kind, amount }) => (kind === "deposited" ? sum + amount : sum - amount),
    0,
  );
}
```

### Saga in a few lines

```ts
interface Step {
  run(): Promise<void>;
  undo(): Promise<void>;
}

/** After a failure, undoes what was done, last step first. */
export async function runSaga(steps: readonly Step[]): Promise<void> {
  const done: Step[] = [];
  try {
    for (const step of steps) {
      await step.run();
      done.unshift(step);
    }
  } catch (error) {
    for (const step of done) await step.undo();
    throw error;
  }
}
```

`src/cli/files/write-files.ts` needs the same idea on a small scale: files that were written are
removed when a later one fails (`cli-behavior`).

### Strangler Fig and this tool

It is how a user can move a real project: the new ASP.NET Core application answers the
converted routes, and a proxy sends all others to Express. The report lists which routes are
still missing. The tool does not set up the proxy.

## Choosing

1. Start with one program and clear modules. Every other shape can grow out of it.
2. Split where a change would otherwise touch both sides, not where a diagram looks tidy.
3. Prefer the shape that the next reader already knows.
4. For a generated project, take the shape of the source. Moving to another framework and to
   another architecture at once makes it impossible to say where a difference comes from.
