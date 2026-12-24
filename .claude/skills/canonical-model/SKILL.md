---
name: canonical-model
description: The small behavioral model between reading Express and writing C#, with its steps, conditions and values, and how to extend it. Use when changing src/models/, when a source pattern needs a new kind of step, condition or value, or when deciding whether something belongs in the model.
---

# The behavioral model

`src/models/behavior.ts` says what a route does, without Express and without C#. The analysis
fills it, and the generation reads it. Sections 5.2, 26 and 34 of the specification ask for this
separation, and D-027 holds the choices below.

```ts
app.get("/students/:id", (req, res) => {
  if (req.params.id === "1") return res.json({ name: "Sara" });
  res.status(404).json({ error: "Not found" });
});
```

becomes the path `/students/{id}` and these steps:

```ts
[
  {
    kind: "decide",
    condition: { kind: "equals", input: { kind: "input", from: "path", name: "id" }, to: "1" },
    then: [{ kind: "respond", status: 200, body: { kind: "literal", value: { name: "Sara" } } }],
    otherwise: [],
  },
  { kind: "respond", status: 404, body: { kind: "literal", value: { error: "Not found" } } },
]
```

The way to the output has three steps (D-036): the source becomes a syntax tree, the tree becomes this description, and the
rules of the target framework decide how it is written. So the model says "read a number from the path, and answer 400
when it is none". It does not say how JavaScript reads that number, or how C# does.

## What always holds

- Every way through the steps of a route ends with one `respond` or `answer`, and nothing follows it. The
  analysis checks this. The generation relies on it.
- Only four things change data: the steps `add`, `set`, `put` and `replace`, and the values `next` and `take`. Ask `changesData`.
  Every other value has no side effect. So a `const` is no step: whoever reads its name gets
  the value behind it. The exceptions are the result of a function or a search, a field, a count, a number from a text, every value that can
  fail (`mayFail`), such as one with `req.body.name` inside, and every value that a later change of a list could alter (`readsData`).
- A static list or object is one `literal`. `list` and `record` stand only for those with a value
  of the request inside. `expandLiteral` in the generation opens a literal, so both are written by
  the same code.
- A function is a `FunctionModel` with steps of its own that end with `return`. It stands inside each
  `call`, so a route carries everything it needs. `identifyDeclaration` tells whether two are the same.
- A function with `getsRequest` gets the whole request, so its steps can hold an `input`. Ask `findInputs` what it reads,
  because it can pass the request on to others.
- A function with `givesAnswers` ends with `respond`, `answer` or `pass`. An `answer` step ends a route with the answer of such a function that
  never passes. An `ask` step stands at the start of a route and goes on when there is no answer. `buildAskSteps` makes them. `MiddlewareModel` holds those that the project asks outside of its routes.
- Such a `const` is a `keep` step, so that it is computed once, at its place, and keeps its name. The second `error` in one function is `error#2`.
- `findKinds` says what a value can be, such as `text`, `missing` or `null`. The analysis uses it to
  refuse what C# would answer differently, and the generation to choose a type. Ask it instead of
  looking at where a value comes from.
- The kind `json` is any value of a request body, also a missing one or `null`. Only on such a value can the
  source read a `field`, which fails or is missing when there is no value to look in.
- An `input` of the body with a `record` is a body whose fields have known types. Its fields are read with `property`, like
  those of an item. `analysis/bodies/` finds them (D-039). Without a `record`, the body and all in it is `json`.
- A `RecordModel` holds the fields of such a body or of the items of a list. Ask `findRecord` where a `property` comes from.
- A `ListModel` is a list of records that the project holds, and `stored` is a use of it. `item` and `items` are the kinds
  of what a `search` finds. Its `fields` say what a `property` can be. They cover the items
  at the start and all that the routes write.
- A `CounterModel` is a number that the project counts up, for new IDs. `counter` reads it, and `next` counts.
- A `new-item` stands only where it goes into a list: in `add`, `put` or a `keep`.
- A check narrows what comes after it: behind `if (!student) return ...`, `student` cannot be missing, and behind
  `if (typeof name !== "string") return ...`, `name` is a text. `declared` then holds what it was before, because C# needs a cast. `narrowScope`
  in the analysis does this, so the model holds a `named` value with fewer kinds there.
- `numbers` of a parameter holds every number that the calls give it, when all of them stand in the code. Only then can it be a status.
- `RequestBody` belongs to the project, not to a route: it answers a request with broken JSON on every path.
- A path parameter stands in braces, as in OpenAPI. Ask `src/models/route-path.ts` how two paths
  relate. Do not compare them yourself.

## Say what it means, not how it is written

Name a kind after its meaning, and write the exact meaning next to it, including a missing value,
empty text and a list. Both sides depend on it.

| JavaScript | Kind | Why not the JavaScript word |
| --- | --- | --- |
| `if (req.query.q)` | `filled` | "Truthy" is an idea of JavaScript |
| `=== undefined` | `missing` | C# has no `undefined` |
| `=== null` | `null` | C# writes both as `null`, so a value that can be missing and `null` is refused. For `json` the two are kept apart |
| `isNaN(x)` | `no-number` | NaN is a value of a floating point type, and other languages may have none. `mayBeNaN` tells where it can come from |
| `typeof x === "string"` | `typed` as `text` | It tells one value from a repeated one, and a text from a number |

The test for a new name: could another source framework fill it, and another target read it?

These habits of JavaScript and Express are still in the model. The slices of V0.3 take them out, so do not build on them:

- What a missing body means in Express 4 and in Express 5. It is left only for a body without a `record`.
- A negative place in a list, as in `splice(-1)`.
- Texts such as `0x3` that JavaScript reads as numbers.

## Adding a kind

1. Find out first how Express and .NET behave, with running servers and the difficult values:
   missing, empty, blank, repeated, another case, encoded characters.
2. See whether the existing kinds can say it. `!==` is `not` around `equals`, not a new kind.
3. Add it to the union. `npm run typecheck` and `npm run lint` then show each `switch` that has to
   handle it. `find-values.ts` must also open the values inside it.
4. Read it, write it, and test each side alone. Then add it to `tests/e2e/request-values.ts` `body-values.ts`, `list-values.ts`, `change-values.ts`, `middleware-values.ts`, `helper-values.ts` or `dto-values.ts`.
5. If the target would answer differently, look in D-036. When the difference is accepted there, use the way of the target and
   record it (`migration-testing`). Otherwise report the route. Never store a guess in the model.

## Not yet

- V0.4 adds the version number, the JSON schema and the source line of each step
  ([roadmap](../../../docs/roadmap.md)). Until then the model never leaves the memory of one run.
- Do not add an identifier, a confidence or an empty field for a later release.
