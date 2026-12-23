---
name: design-principles
description: SOLID, DRY and a catalog of design patterns with examples, tied to this engine and the C# it generates. Use when choosing a structure for a new part, when a change touches many files, when a design pattern or principle is named, or when reviewing whether an abstraction is needed.
---

# Choosing a design

Start from the problem. A principle says what a good solution looks like, and a pattern is a
known solution with a name. Neither is a reason to change code that is clear and works.

`clean-code` has the rules for writing a file, and `engine-architecture` says which folder may
know what. They win when something here seems to disagree.

## Before a new part

1. **What will change?** Name the change that is expected, with its release. If nothing is
   expected, write the plain version.
2. **How many places does that change touch today?** One is fine. When the same change needs
   several files, look for the fact that they share.
3. **Who should not know about it?** That side gets a plain value or a function, not the
   details.
4. **What is the smallest form that solves it?** Take the first one that is enough: a
   function, a union with a `switch`, a table, a function as a parameter, an interface, a
   class.
5. **How is it tested?** If the design needs fake objects to be tested, go back to step 3.

Write a decision (`project-docs`) when the choice binds later work.

## SOLID in this engine

| Principle | Means here | Example | Do not |
| --- | --- | --- | --- |
| Single responsibility | A file has one reason to change | `read-path.ts` changes only when the supported paths change | Split a clear function because of its length |
| Open and closed | A new case is a new entry or step, and the old ones stay as they are | A new message is a new function in `problems/` | Add an extension point that nobody uses yet |
| Liskov substitution | Whoever gets a value may use it by its type alone | Each `Result` is either a value or a problem, and no caller asks where it came from | Inherit to share code. Inherit only when every use of the parent stays right |
| Interface segregation | A function asks for the fields it uses | `collectRoutes` takes the calls and the app count, not the whole project | Pass a large object "because it is there" |
| Dependency inversion | Both sides depend on a plain model, and details stay at the edge | Analysis and generation meet only in `src/models/` | Add an interface with one implementation |

In TypeScript a function type is already an interface with one method, so most of these need
no class:

```ts
type PathTest = (path: string) => boolean;

/** Depends on the question "is it affected?", not on how somebody answers it. */
function findAffected(paths: readonly string[], mayAffect: PathTest): string[] {
  return paths.filter(mayAffect);
}

export const affected = findAffected(["/admin/a", "/b"], (path) => path.startsWith("/admin"));
```

## DRY: one fact, one place

DRY is about knowledge, not about lines that look alike. Ask: when this fact changes, must
the other place change too?

- **Yes:** it is one fact. Give it one owner; `engine-architecture` lists the owners. Then
  use it from there, also in messages and tests of other parts:

  ```ts
  const DEEPEST_LEVEL = 31;

  export function isTooDeep(depth: number): boolean {
    return depth > DEEPEST_LEVEL;
  }

  // Wrong: "more than 31 levels". The number would be written twice.
  export const message = `The response has more than ${String(DEEPEST_LEVEL)} nested levels.`;
  ```

- **No:** the copies may grow apart. Leave them. Express and C# both ignore case in some
  names, for different reasons.
- **Not sure:** wait for the third copy. Joining two things is easier than separating what
  was joined wrongly. A shared function that gets a new `boolean` for each caller was joined
  wrongly.
- Tests may repeat values on purpose. A test that computes its expected value with the code
  under test proves nothing.

Related rules with the same limit: **KISS**, take the simplest form that works. **YAGNI**,
do not build for a release that has not started (rule 10 of `clean-code`).
**Composition over inheritance**, put parts together instead of deriving them.
**Law of Demeter**, talk to what you were given and not to what hangs three levels behind it.

## Which pattern for which problem

Find the problem first, then read only that file. Each entry has an example, says where the
engine uses the pattern or when it may need it, and when not to use it.

| Problem | Patterns | File in `references/` |
| --- | --- | --- |
| Creating something has variants or many steps | Factory Method, Abstract Factory, Builder, Prototype, Singleton | `creational.md` |
| Parts do not fit, or a part should do more without changing it | Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy | `structural.md` |
| Behavior varies, or many objects work together | Chain of Responsibility, Command, Interpreter, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor | `behavioral.md` |
| Failure, variants, tables, laziness and rules in TypeScript | Result, Discriminated Union, Parse at the Edge, Pipeline, Functional Core, Registry, Specification, Null Object, Branded Type, Dependency Injection, Memoization, Lazy Sequence, Two Phases, Retry | `typescript.md` |
| The C# project that is generated, its data and its requests | Dependency Injection, Service Layer, DTO, Mapper, Repository, Unit of Work, Specification, Entity and Value Object, Aggregate, Domain Event, Options, Middleware, CQRS and Mediator, Optimistic Concurrency, Cache-Aside, Resilience, Background Queue, Outbox, Idempotency Key | `dotnet.md` |
| The shape of a whole program or system | Layers, Hexagonal, Clean, Vertical Slice, Pipes and Filters, Microkernel, MVC, Modular Monolith, Microservices, Event-Driven, Event Sourcing, Saga, Strangler Fig, Anti-Corruption Layer, API Gateway | `architecture.md` |

### What the engine uses and what comes next

| Release | Problem | Pattern |
| --- | --- | --- |
| Now | Read, then write, then save | Pipeline, Functional Core |
| Now | An unsupported pattern is a normal outcome | Result |
| Now | A usage of Express has several kinds | Discriminated Union |
| Now | A caller decides how to compare or report | Strategy, as a function |
| Now | Folders hide their files | Facade, the `index.ts` |
| V0.2 | `GET` is written in several files, and `POST` would touch each | Registry: one table of methods |
| V0.3 | The generated project gets services | Service Layer and Dependency Injection, in C# |
| V0.6 | Prisma has its own form for tables and queries | Adapter to the model |
| V0.8 | Rules are chosen, ordered and may conflict | Registry, Specification, Strategy |
| V1.0 | An interrupted migration continues | Memento |
| V1.1 | An AI provider can be replaced or missing | Adapter, Null Object, Retry |
| V2.0 | A second source framework | Abstract Factory, or a plain table of two functions |

A row for a later release is an idea, not a plan. Decide again when the release starts, with
the real code in front of you.

## Naming a pattern in code

- Name a thing after its job: `readPath`, not `PathReaderStrategy`. A comment may name the
  pattern when that helps the reader.
- `Factory`, `Manager`, `Helper`, `Base` and `Abstract` in a name often hide that nobody
  could say what the part does.

## Signs of a wrong design

| Sign | Likely cause | Try |
| --- | --- | --- |
| One change touches many files | One fact has several owners | One owner, or a table |
| One file changes for unrelated reasons | It has several jobs | Split by reason |
| A function takes flags that switch its behavior | Two functions were joined | Separate them |
| The same `switch` stands in several places | The cases have no home | A table with one entry for each case |
| A test needs many fake objects | The logic is mixed with disk or network | Functional Core |
| A layer only passes calls on | It was built for a future that did not come | Remove it |
| A class everything depends on | It grew into a God Object | Give each caller the part it uses |
| `if (x instanceof A) ... else if (x instanceof B)` | The type does not say which case it is | Discriminated Union |

## Before you finish

1. Can you say the problem without the name of the pattern?
2. Is the code shorter or easier to change than the plain version? Compare them.
3. Would you still choose it if the expected change never came?

If one answer is no, take the plain version.
