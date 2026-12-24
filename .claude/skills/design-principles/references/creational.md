# Creational patterns

They separate how something is made from who uses it. In TypeScript a function that returns an
object is usually enough.

## Factory Method

**Problem:** the caller knows what it needs, but not which variant.

```ts
type PathTest = (path: string) => boolean;

/** Makes the right test for a call on the app. The caller only uses the result. */
export function createPathTest(method: "use" | "get", expected: string): PathTest {
  return method === "use"
    ? (path) => path === expected || path.startsWith(`${expected}/`)
    : (path) => path === expected;
}
```

- **Here:** `findRouteTest` in `analysis/interference/`.
- **Not when:** there is one variant. Create the object directly.

The classic form is a method that subclasses replace. Use it only in a class framework that
asks for it.

## Abstract Factory

**Problem:** several parts must come from the same family, and mixing families is a mistake.

```ts
interface SourceFramework {
  findRoutes(code: string): string[];
  readVersion(packageJson: string): string | undefined;
}

const express: SourceFramework = {
  findRoutes: (code) => (code.includes("app.get") ? ["/express"] : []),
  readVersion: () => "5",
};
const fastify: SourceFramework = {
  findRoutes: (code) => (code.includes("fastify.get") ? ["/fastify"] : []),
  readVersion: () => "5",
};

/** One choice decides the whole family, so routes and version cannot come from two frameworks. */
export function chooseFramework(name: "express" | "fastify"): SourceFramework {
  return name === "express" ? express : fastify;
}
```

- **Here:** not used. A second source framework comes in V2.0.
- **Not when:** there is one family, which is today.

## Builder

**Problem:** an object needs many steps or optional parts, and half of it must not be used.

```ts
class ControllerBuilder {
  readonly #name: string;
  readonly #actions: string[] = [];

  constructor(name: string) {
    this.#name = name;
  }

  addAction(name: string): this {
    this.#actions.push(`    public IActionResult ${name}() => Ok();`);
    return this;
  }

  build(): string {
    if (this.#actions.length === 0) throw new Error(`${this.#name} has no actions`);
    return `public class ${this.#name} : ControllerBase\n{\n${this.#actions.join("\n")}\n}\n`;
  }
}

export const code = new ControllerBuilder("HelloController").addAction("Get").build();
```

- **Here:** not used. `writeController` gets all parts at once and fills a template.
- **In the generated code:** `WebApplication.CreateBuilder(args)` is one.
- **Not when:** an object literal with optional fields says the same.

## Prototype

**Problem:** a new object is almost the same as an existing one.

```ts
interface Interference {
  position: number;
  timing: "in-place" | "around-app";
}

const found: Interference = { position: 12, timing: "in-place" };

/** A copy with one difference. The first object does not change. */
export const around: Interference = { ...found, timing: "around-app" };

/** The spread copies one level. This copies all of them. */
export const separate = structuredClone(found);
```

- **Here:** `interferenceAround` copies the result of `interferenceAt`.
- **Not when:** the copy shares an inner array that somebody changes. Use `structuredClone`.

## Singleton

**Problem:** there must be exactly one of something, such as a loaded configuration.

```ts
/** A module runs once, so a constant in it exists once. No class is needed. */
export const KEYWORDS: ReadonlySet<string> = new Set(["class", "namespace"]);
```

- **Here:** constants such as `KEYWORDS` in `generation/csharp/`.
- **Not when:** the value changes. Shared changing state makes one test depend on another, and
  breaks rule 5 of `clean-code`. Pass the value as an argument.
- **In the generated code:** `AddSingleton` lets the container keep one object. See
  Dependency Injection in `dotnet.md`.
