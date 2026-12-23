# 7. Rule-Based Mapping Engine

## 7.1 Definition

The Rule-Based Mapping Engine is an independent, reusable subsystem. It determines how source elements map to target elements and how transformations are executed.

It must not be tightly coupled to Express.js or ASP.NET Core.

## 7.2 Twelve Rule Categories

- Language Mapping Rules: language constructs, primitive types, async/await, functions, and methods (e.g. TypeScript → C#, `Promise<T>` → `Task<T>`).
- Type and Data Structure Mapping Rules: interfaces, classes, enums, generics, arrays, collections, nullable types, and constraints.
- Framework Component Mapping Rules: Express Router → ASP.NET Core Routing; middleware and request handlers.
- Architecture Mapping Rules: controllers, application services, domain entities, repositories, and layer placement.
- Design Pattern Mapping Rules: Repository, Unit of Work, Dependency Injection, Factory, Strategy, and Observer.
- API and Routing Mapping Rules: HTTP methods, routes, parameters, request bodies, responses, status codes, headers, authentication, and authorization.
- Business Logic Mapping Rules: preservation of validation conditions, calculations, constraints, execution order, and state transitions.
- Data Access and ORM Mapping Rules: Prisma → EF Core, CRUD, queries, relationships, transactions, and loading behavior.
- Database Schema Mapping Rules: tables, columns, types, keys, indexes, constraints, defaults, and nullability. MVP policy is to preserve schema and data.
- Dependency and Library Mapping Rules: e.g. Zod → FluentValidation, Winston → Serilog, Prisma → EF Core. Equivalence statuses: Direct Equivalent, Partial Equivalent, Custom Required, Unsupported.
- Infrastructure and Configuration Mapping Rules: environment variables, logging, caching, background jobs, file storage, Docker, email, HTTP clients, and messaging.
- Behavior and Error Handling Mapping Rules: exceptions, error responses, execution order, side effects, transactions, async behavior, events, retry, timeout, and state changes.

## 7.3 Four Organizational Groups

| Group | Included Categories |
| --- | --- |
| Code Transformation | Language, Types, Framework Components, Design Patterns |
| Architecture Transformation | Architecture, API/Routing, Dependencies |
| Data Transformation | Data Access/ORM, Database Schema |
| Behavior and Runtime Preservation | Business Logic, Infrastructure, Behavior/Error Handling |

The four groups are organizational; all twelve categories remain independently identifiable.

## 7.4 Rule Governance Levels

### Core Rules — Immutable

- Cannot be edited, deleted, disabled, or overridden.
- Used for safety invariants and mandatory engine guarantees.
- Examples: original-project protection, source traceability, and prevention of unauthorized destructive operations.

Not every ordinary type mapping should be Core. A common mapping such as string-to-string may require specialized semantic rules.

### System Rules — Restricted

- Platform-provided defaults.
- Selected options may be configurable.
- Cannot be deleted.
- Disabling is governed by policy.

### Project Rules — Editable

- Project-specific.
- Can be edited, enabled, and disabled.
- Can define project-level alternatives.
- Can override eligible defaults, but never Core safety invariants.

### Custom Rules — Fully Customizable

- Developer-created.
- Editable, deletable, enableable, disableable, versionable, and testable.
- May be shared in the future.
- Must still pass governance and validation.

## 7.5 Rule Definition and Hybrid Execution

Use a hybrid definition system:

YAML/JSON + AST Transformation + Templates

The definition describes:

- Identity and category.
- Source matching conditions.
- Target mapping.
- Governance.
- Dependencies and priority.
- Execution strategy.
- Validation and metadata.

Illustrative rule:

```yaml
id: core.type.string
name: String Type Mapping
category: language-mapping

source:
  language: typescript
  type: string

target:
  language: csharp
  type: string

governance:
  level: core
  editable: false
  deletable: false
  disableable: false
  overridable: false

enabled: true
```

Illustrative project rule:

```yaml
id: project.express.controller.mapping
name: Express Controller Mapping
category: framework-component

source:
  framework: express
  component: controller

target:
  framework: aspnetcore
  component: minimal-api

governance:
  level: project
  editable: true
  deletable: false
  disableable: true
  overridable: true

enabled: true
priority: 200
```

These examples are conceptual. The production DSL and schema must be specified and validated during implementation.

## 7.6 Rule Engine Components

- Rule Repository.
- Rule Definition Schema / DSL.
- Rule Parser.
- Rule Matcher.
- Rule Governance Manager.
- Rule Resolver.
- Rule Dependency Resolver.
- Rule Execution Engine.
- AST Transformation Provider.
- Template Engine.
- Rule Validator.
- Rule Testing Framework.
- Rule Registry.

Separation of responsibilities:

- YAML/JSON defines applicability and intent.
- AST providers perform structural transformations.
- Templates generate repeatable structures.
- Code Generator writes target files.
- Validation Engine checks results.

Advanced custom code may be supported later through a restricted SDK and sandbox. Untrusted arbitrary code must not execute directly in the core engine.

## 7.7 Rule Execution Flow

```mermaid
flowchart TD
    A[Source Element] --> B[Rule Matcher]
    B --> C[Candidate Rules]
    C --> D[Governance Check]
    D --> E[Rule Resolver]
    E --> F[Dependency Resolver]
    F --> G[Rule Execution Engine]
    G --> H[AST Transformation]
    G --> I[Template Engine]
    H --> J[Generated Target Structure]
    I --> J
    J --> K[Rule Validation]
    K --> L{Valid?}
    L -->|Yes| M[Record Rule Execution]
    L -->|No| N[Report Conflict or Failure]
```

## 7.8 Priorities and Conflicts

Proposed defaults:

| Rule Level | Priority |
| --- | --- |
| System | 100 |
| Project | 200 |
| Custom | 300 |

Priority is not permission. Higher-priority rules cannot bypass Core safety constraints.

The resolver considers governance, applicability, specificity, priority, dependencies, compatibility, and conflicts. If equally applicable rules remain ambiguous, execution stops and requests a decision.

## 7.9 Rule Lifecycle

- Create or edit rule.
- Validate definition.
- Run rule tests.
- Preview transformation (dry run).
- Obtain developer approval.
- Activate rule.
- Execute rule.
- Validate result.
- Save version and audit history.

Maintain version history, author, change reason, test results, and rollback capability.
