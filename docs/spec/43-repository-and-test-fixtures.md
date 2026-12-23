# 43. Repository and Test Fixtures

## 43.1 Initial layout

src/cli/ - command entry points. src/analysis/ - source reading and route analysis. src/models/ - internal representations. src/generation/ - C# output. templates/aspnet/ - target templates. fixtures/hello-api/ - reference source. tests/ - automated checks. Root files include package.json, tsconfig.json, README.md and .gitignore.

## 43.2 Grow only when needed

Add extraction, mapping, validation, orchestration and AI modules when their first supported capability is implemented. Keep interfaces small and document dependencies. Store migration state in SQLite when persistent workflow state becomes necessary.

## 43.3 Reference projects

Maintain hello-api, student-crud, business-rules, messy-students, prisma-students and order-management as capabilities are added. Each fixture needs source input, expected behavior, supported patterns and known limitations.

## 43.4 Regression strategy

Run prior fixtures on each change. Compare HTTP status and JSON where executable environments are available. For database fixtures, use isolated seeded databases and compare relevant effects. Store expected reports for unsupported constructs.
