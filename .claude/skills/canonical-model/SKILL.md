---
name: canonical-model
description: What is settled and what is open about the Canonical Model, the description between reading a source and writing a target. Use when a task touches the description of what code does, its form or its file, or when deciding whether something belongs in it.
---

# The Canonical Model

It stands between reading and writing: it says what the source does, without saying how the source framework or the
target framework writes it.

**Its form is not agreed yet.** Ali decides on it. Do not write types, a schema or a file format for it before that, and do not take the
form of the old tool. When it is agreed, this skill is rewritten.

## Settled (section 26 of the specification)

- It is independent of the source and the target framework.
- It is separate from the model of the source, the model of the target and the plan.
- Uncertainty is explicit. What was not understood is said, never guessed.

## The test for anything in it

Could another source framework fill it, and could another target read it? `controllerName`, `router` and `reqHandler` fail this test.

Name a thing after its meaning, not after the word of one language:

| JavaScript | Say | Why |
| --- | --- | --- |
| `=== undefined` | missing | Other languages have no `undefined` |
| `if (value)` | filled, with its exact meaning next to it | "Truthy" is an idea of JavaScript |
| `next()` | the request goes on | It is a word of one framework |

## Lessons from the old tool

- A description of whole purposes, such as "a CRUD route", fits few routes. That is an observation, not a decided form.
- Free text in the description is where guesses slip in.
- Habits of the source get into the description unnoticed, such as how JavaScript reads `0x3` as a number. Ask for each entry whether the
  developer meant it or the language did it.
