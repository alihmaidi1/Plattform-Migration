# 40. Release Schedule

## 40.1 Sequence

V0.1: first conversion. V0.2: basic CRUD. V0.3: organized output. V0.4: initial behavioral model. V0.5: business logic extraction. V0.6: database support. V0.7: richer behavior. V0.8: mapping rules. V0.9: validation. V1.0: stable initial MVP.

V1.1: Business Logic Agent. V1.2: AI test suggestions. V1.3: Mapping Agent. V1.4: Validation Agent. V1.5: multi-feature workflow. V1.6: middleware patterns. V1.7: transactions. V1.8: larger projects. V2.0: an additional migration path if justified.

## 40.2 Planning assumptions

A sprint may take one or two weeks depending on available time and experience. A release can span multiple sprints. Reassess estimates after the first working conversion. Prioritize demonstrated value and dependencies over a fixed calendar.

## 40.3 Initial technology choices

Use TypeScript and Node.js for the core, Commander.js for CLI, TypeScript Compiler API for parsing, Vitest for tests and C# templates for initial generation. Use the .NET SDK for builds. Add JSON Schema and Ajv, SQLite, PostgreSQL, EF Core and AI providers as their releases require them.
