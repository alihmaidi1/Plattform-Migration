# 29. Handling Unstructured Source Projects

Specification addendum v1.1 | Extends Sections 4, 5, 8, 10, 11 and 13.

## 29.1 Objective

Real source projects may mix routing, business decisions, persistence and response handling in a single function. They may lack tests or documentation. The platform shall recover supported behavior from evidence before generating target code.

The original project remains read only. The platform may organize its internal representations and generate a clean target architecture from the approved model. Refactoring the source is not a prerequisite.

## 29.2 Analysis strategy

Use a hybrid, deterministic-first approach. Parse supported TypeScript with an AST provider, identify Express entry points and routes, and follow references across functions, imports and data access calls. Build a dependency graph with source locations.

For each feature, trace supported execution paths from input to response and side effects. Record validation, branches, calculations, persistence operations, error paths and execution order. Shared helpers may belong to multiple features.

Use existing tests and configuration as additional evidence. Where analysis cannot resolve dynamic registration, reflection, indirect calls or external behavior, record the affected elements as unresolved.

## 29.3 Complexity and review

Report structural complexity, unresolved references, unsupported constructs and missing tests per feature. An optional descriptive classification may summarize findings. Decisions shall use concrete evidence and impact, not a single project score.
