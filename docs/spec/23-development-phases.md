# 23. Development Phases

## Phase 1 — Core Foundation

Build CLI, project initialization, source isolation, scanner, basic discovery, metadata, logging, and migration state foundation.

Acceptance: source is unchanged; working copy is created; initial structure and technologies are identified.

## Phase 2 — Source Analysis

Build TypeScript parsing, Express analysis, AST extraction, dependency graph, route/controller/service/repository detection, database metadata extraction, and API analysis.

Acceptance: structured project overview; traceable findings; uncertainty and unsupported elements reported.

## Phase 3 — Canonical Model

Build schema, model builder, serialization, validation, versioning, evidence references, and review mechanism.

Acceptance: framework-independent representation with traceability and explicit uncertainty.

## Phase 4 — Rule Engine

Build rule schema, repository, parser, matcher, governance, resolver, dependency resolver, validator, tests, versioning, AST integration, and templates.

Acceptance: built-in and project rules work; Core invariants cannot be overridden; conflicts are detected and execution is traceable.

## Phase 5 — Target Architecture and Generation

Build ASP.NET Core provider, architecture templates, C# generation, controllers, services, DTOs, dependency injection, and EF Core mappings.

Acceptance: supported Canonical Model elements generate into the selected target architecture.

## Phase 6 — Migration Planner and Feature Workflow

Build feature identification, dependency ordering, migration plan, feature state, approvals, feedback, and checkpoints.

Acceptance: features migrate individually; approval is explicit; migration resumes after interruption.

## Phase 7 — Validation

Build compilation, API contract, database, behavior, differential testing, and reports.

Acceptance: failures and observable differences are detected; coverage and limitations are accurately reported.

## Phase 8 — AI Integration

Build provider abstraction, semantic requests, structured responses, uncertainty handling, usage tracking, proposal validation, and human approval.

Acceptance: deterministic operations work without AI; AI assists unresolved problems; invalid suggestions are not silently applied.

## Phase 9 — Integration and Delivery

Build end-to-end workflow, final integration, final validation, reports, resume, rollback, packaging, and documentation.

Acceptance: complete supported migration via CLI; source unchanged; audit and validation reports produced.

## Phase 10 — Future Extensibility

Additional frameworks, languages, database providers, plugin system, MCP server, GUI, rule sharing/marketplace, and additional migration strategies. These are not required for the initial MVP.
